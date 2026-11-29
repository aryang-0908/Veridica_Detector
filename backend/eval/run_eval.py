"""Reproducible 60-item evaluation harness for VERIDICA (30 images + 30 claims)."""

import asyncio
import json
import os
import statistics
import sys
import time
from pathlib import Path

import httpx

BACKEND_DIR = Path(__file__).resolve().parent.parent
os.chdir(BACKEND_DIR)
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from services.image_detector import smaug_service
from services.news_verifier import verify_news_claim_service

EVAL_DIR = Path(__file__).resolve().parent
CACHE_DIR = EVAL_DIR / "cache" / "images"
CLAIMS_PATH = EVAL_DIR / "claims_dataset.json"
RESULTS_PATH = EVAL_DIR / "eval_results.json"

DATASET_NAME = "eddyfox8812/ai-vs-real-2k-images"
TARGET_PER_CLASS = 15  # 15 AI + 15 REAL = 30 labelled images


def fetch_labelled_images() -> list[dict]:
    """Fetch 15 AI (label=0) and 15 REAL (label=1) images from HF test split."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    items: list[dict] = []
    counts = {"AI": 0, "REAL": 0}
    offset = 0

    with httpx.Client(timeout=30.0, follow_redirects=True) as client:
        while (counts["AI"] < TARGET_PER_CLASS or counts["REAL"] < TARGET_PER_CLASS) and offset < 500:
            url = (
                f"https://datasets-server.huggingface.co/rows"
                f"?dataset={DATASET_NAME}&config=default&split=test&offset={offset}&length=40"
            )
            resp = client.get(url)
            resp.raise_for_status()
            rows = resp.json().get("rows", [])
            if not rows:
                break

            for entry in rows:
                row = entry["row"]
                label_idx = row.get("label")
                label = "AI" if label_idx == 0 else "REAL" if label_idx == 1 else None
                if not label or counts[label] >= TARGET_PER_CLASS:
                    continue

                img_info = row.get("image") or {}
                src_url = img_info.get("src")
                if not src_url:
                    continue

                ext = ".png" if ".png" in src_url.lower() else ".jpg"
                filename = f"{label.lower()}_{counts[label] + 1:02d}{ext}"
                local_path = CACHE_DIR / filename

                if not local_path.exists():
                    img_resp = client.get(src_url)
                    if img_resp.status_code != 200 or len(img_resp.content) < 512:
                        continue
                    local_path.write_bytes(img_resp.content)

                counts[label] += 1
                items.append(
                    {
                        "id": f"IMG_{label}_{counts[label]:02d}",
                        "label": label,
                        "path": str(local_path),
                        "source_row_idx": entry.get("row_idx"),
                    }
                )

            offset += 40

    return items


def run_image_eval(image_items: list[dict]) -> dict:
    """Evaluate all 30 labelled images through SmaugImageDetectorService."""
    records = []
    latencies = []

    tp_ai = 0
    tn_real = 0
    fp_ai = 0
    fn_ai = 0
    uncertain_ai = 0
    uncertain_real = 0
    errors = 0

    for idx, item in enumerate(image_items, start=1):
        img_path = Path(item["path"])
        raw_bytes = img_path.read_bytes()
        t0 = time.perf_counter()
        try:
            out = smaug_service.analyze(img_path, raw_bytes)
            ms = (time.perf_counter() - t0) * 1000.0
            latencies.append(ms)
            pred = out.classification

            if item["label"] == "AI":
                if pred == "LIKELY AI-GENERATED":
                    tp_ai += 1
                    correct = True
                elif pred == "UNCERTAIN / INCONCLUSIVE":
                    uncertain_ai += 1
                    correct = False
                else:
                    fn_ai += 1
                    correct = False
            else:
                if pred == "LIKELY AUTHENTIC":
                    tn_real += 1
                    correct = True
                elif pred == "UNCERTAIN / INCONCLUSIVE":
                    uncertain_real += 1
                    correct = False
                else:
                    fp_ai += 1
                    correct = False

            records.append(
                {
                    "id": item["id"],
                    "ground_truth": item["label"],
                    "prediction": pred,
                    "correct": correct,
                    "ai_prob": out.ai_generated_probability,
                    "confidence": out.confidence_score,
                    "ela_score": out.ela_anomaly_score,
                    "latency_ms": round(ms, 1),
                }
            )
            print(
                f"[IMG {idx:02d}/{len(image_items)}] {item['id']} truth={item['label']} "
                f"pred={pred} ({out.confidence_score:.1f}%) {ms:.0f}ms"
            )
        except Exception as exc:
            errors += 1
            records.append({"id": item["id"], "ground_truth": item["label"], "error": str(exc)})
            print(f"[IMG {idx:02d}/{len(image_items)}] {item['id']} ERROR: {exc}")

    total = len(image_items)
    decisive = tp_ai + tn_real + fp_ai + fn_ai
    strict_acc = ((tp_ai + tn_real) / total * 100.0) if total else 0.0
    decisive_acc = ((tp_ai + tn_real) / decisive * 100.0) if decisive else 0.0
    precision_ai = (tp_ai / (tp_ai + fp_ai) * 100.0) if (tp_ai + fp_ai) else 0.0
    recall_ai = (tp_ai / 15 * 100.0)

    return {
        "dataset": f"{DATASET_NAME} (test split)",
        "total": total,
        "tp_ai": tp_ai,
        "tn_real": tn_real,
        "fp_ai": fp_ai,
        "fn_ai": fn_ai,
        "uncertain": uncertain_ai + uncertain_real,
        "uncertain_ai": uncertain_ai,
        "uncertain_real": uncertain_real,
        "errors": errors,
        "strict_accuracy_pct": round(strict_acc, 1),
        "decisive_accuracy_pct": round(decisive_acc, 1),
        "ai_precision_pct": round(precision_ai, 1),
        "ai_recall_pct": round(recall_ai, 1),
        "median_latency_ms": round(statistics.median(latencies), 1) if latencies else 0.0,
        "records": records,
    }


async def run_claims_eval(claims: list[dict]) -> dict:
    """Evaluate all 30 labelled claims through verify_news_claim_service."""
    records = []
    latencies = []

    tp_true = 0
    tn_false = 0
    fp_true = 0  # FALSE claim judged VERIFIED / MOSTLY TRUE
    fn_false = 0  # TRUE claim judged FALSE / MISLEADING
    inconclusive_true = 0
    inconclusive_false = 0
    errors = 0

    for idx, item in enumerate(claims, start=1):
        t0 = time.perf_counter()
        try:
            res = await verify_news_claim_service(item["claim"], None)
            ms = (time.perf_counter() - t0) * 1000.0
            latencies.append(ms)
            verdict = res.verdict

            if item["label"] == "TRUE":
                if verdict in ("VERIFIED", "MOSTLY TRUE"):
                    tp_true += 1
                    correct = True
                elif verdict in ("FALSE", "MISLEADING"):
                    fn_false += 1
                    correct = False
                else:
                    inconclusive_true += 1
                    correct = False
            else:
                if verdict in ("FALSE", "MISLEADING"):
                    tn_false += 1
                    correct = True
                elif verdict in ("VERIFIED", "MOSTLY TRUE"):
                    fp_true += 1
                    correct = False
                else:
                    inconclusive_false += 1
                    correct = False

            records.append(
                {
                    "id": item["id"],
                    "category": item["category"],
                    "ground_truth": item["label"],
                    "verdict": verdict,
                    "correct": correct,
                    "sources_count": len(res.sources),
                    "latency_ms": round(ms, 1),
                }
            )
            print(
                f"[CLM {idx:02d}/{len(claims)}] {item['id']} truth={item['label']} "
                f"verdict={verdict} sources={len(res.sources)} {ms:.0f}ms"
            )
        except Exception as exc:
            errors += 1
            records.append(
                {"id": item["id"], "ground_truth": item["label"], "error": str(exc)}
            )
            print(f"[CLM {idx:02d}/{len(claims)}] {item['id']} ERROR: {exc}")

    total = len(claims)
    inconclusive = inconclusive_true + inconclusive_false
    decisive = tp_true + tn_false + fp_true + fn_false
    strict_acc = ((tp_true + tn_false) / total * 100.0) if total else 0.0
    decisive_acc = ((tp_true + tn_false) / decisive * 100.0) if decisive else 0.0

    return {
        "dataset": "VERIDICA 30-claim factual suite (15 TRUE / 15 FALSE)",
        "total": total,
        "tp_true": tp_true,
        "tn_false": tn_false,
        "fp_true": fp_true,
        "fn_false": fn_false,
        "inconclusive": inconclusive,
        "inconclusive_true": inconclusive_true,
        "inconclusive_false": inconclusive_false,
        "errors": errors,
        "strict_accuracy_pct": round(strict_acc, 1),
        "decisive_accuracy_pct": round(decisive_acc, 1),
        "median_latency_ms": round(statistics.median(latencies), 1) if latencies else 0.0,
        "records": records,
    }


async def main() -> None:
    print("Fetching 30 labelled images (15 AI / 15 REAL)...")
    image_items = fetch_labelled_images()
    print(f"Fetched {len(image_items)} images.")

    claims = json.loads(CLAIMS_PATH.read_text(encoding="utf-8"))
    print(f"Loaded {len(claims)} labelled claims.")

    image_summary = run_image_eval(image_items)
    claims_summary = await run_claims_eval(claims)

    total_items = image_summary["total"] + claims_summary["total"]
    total_correct = (
        image_summary["tp_ai"]
        + image_summary["tn_real"]
        + claims_summary["tp_true"]
        + claims_summary["tn_false"]
    )
    overall_acc = (total_correct / total_items * 100.0) if total_items else 0.0

    report = {
        "total_items": total_items,
        "overall_strict_accuracy_pct": round(overall_acc, 1),
        "image_eval": image_summary,
        "news_eval": claims_summary,
    }
    RESULTS_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("\n=== EVAL SUMMARY ===")
    print(f"Total items: {total_items} | Overall strict accuracy: {overall_acc:.1f}%")
    print(
        f"Image Forensics ({image_summary['total']}): strict={image_summary['strict_accuracy_pct']}% "
        f"| decisive={image_summary['decisive_accuracy_pct']}% | uncertain={image_summary['uncertain']} "
        f"| FP={image_summary['fp_ai']} FN={image_summary['fn_ai']} | median={image_summary['median_latency_ms']}ms"
    )
    print(
        f"News Claims ({claims_summary['total']}): strict={claims_summary['strict_accuracy_pct']}% "
        f"| decisive={claims_summary['decisive_accuracy_pct']}% | inconclusive={claims_summary['inconclusive']} "
        f"| FP={claims_summary['fp_true']} FN={claims_summary['fn_false']} | median={claims_summary['median_latency_ms']}ms"
    )


if __name__ == "__main__":
    asyncio.run(main())
