"""Train a lightweight frozen-feature forensic classifier on top of SMAUG + ELA features.

No LoRA or transformer modification required. Uses frozen SMAUG global/patch scores
plus 4x4 spatial Error Level Analysis (ELA) to train a calibrated scikit-learn head.

Usage (Hugging Face dataset):
    python train_frozen_classifier.py --hf_dataset Hemg/AI-VS-REAL-IMAGE-DETECTION --max_samples 1000

Usage (Local CSV with image_path,label):
    python train_frozen_classifier.py --csv dataset.csv
"""

import argparse
import csv
import logging
import tempfile
from pathlib import Path
from typing import List, Tuple

import joblib
import numpy as np
from PIL import Image
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from services.image_detector import SmaugImageDetectorService

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger("veridica.frozen_trainer")

FEATURE_NAMES = [
    "global_ai_prob",
    "peak_patch_ai_prob",
    "patch_discrepancy",
    "ela_anomaly_score",
    "mean_patch_ai_prob",
]


def extract_features_for_pil(service: SmaugImageDetectorService, img: Image.Image) -> List[float]:
    """Extract the 5 frozen SMAUG + ELA features from a PIL image."""
    service._ensure_loaded()
    rgb = img.convert("RGB")

    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
        tmp_path = Path(tmp.name)
    try:
        rgb.save(tmp_path, format="PNG")
        ela_score = service._compute_ela_anomaly(rgb)
        patches = service._extract_local_patches(rgb)

        global_raw = float(service._detector(str(tmp_path), crops=3))
        global_prob = max(0.0, min(1.0, global_raw)) * 100.0

        if patches:
            patch_scores = service._detector(patches, crops=1, batch_size=8)
            patch_probs = [max(0.0, min(1.0, float(s))) * 100.0 for s in patch_scores]
            peak_prob = max(patch_probs)
            mean_prob = float(np.mean(patch_probs))
        else:
            peak_prob = global_prob
            mean_prob = global_prob

        discrepancy = peak_prob - global_prob
        return [global_prob, peak_prob, discrepancy, ela_score, mean_prob]
    finally:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)


def load_from_csv(csv_path: Path, max_samples: int) -> List[Tuple[Image.Image, int]]:
    rows: List[Tuple[Image.Image, int]] = []
    with csv_path.open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if len(rows) >= max_samples:
                break
            with Image.open(row["image_path"].strip()) as im:
                rows.append((im.convert("RGB"), int(float(row["label"]))))
    return rows


def load_from_hf(dataset_name: str, max_samples: int) -> List[Tuple[Image.Image, int]]:
    from datasets import load_dataset

    ds = load_dataset(dataset_name)
    split = ds["train"].shuffle(seed=42).select(range(min(max_samples, len(ds["train"]))))
    cols = split.column_names
    img_col = "image" if "image" in cols else ("img" if "img" in cols else cols[0])
    lbl_col = "label" if "label" in cols else ("labels" if "labels" in cols else cols[1])
    feat = split.features.get(lbl_col)

    rows: List[Tuple[Image.Image, int]] = []
    for item in split:
        lbl = item[lbl_col]
        if hasattr(feat, "int2str") and isinstance(lbl, int):
            y = 0 if "real" in feat.int2str(lbl).lower() else 1
        elif isinstance(lbl, str):
            y = 0 if "real" in lbl.lower() else 1
        else:
            y = 1 if int(lbl) > 0 else 0
        rows.append((item[img_col].convert("RGB"), y))
    return rows


def train_and_save(samples: List[Tuple[Image.Image, int]], output_path: Path) -> dict:
    service = SmaugImageDetectorService()
    X: List[List[float]] = []
    y: List[int] = []

    for idx, (img, label) in enumerate(samples, start=1):
        feats = extract_features_for_pil(service, img)
        X.append(feats)
        y.append(label)
        if idx % 25 == 0 or idx == len(samples):
            logger.info("Extracted frozen features: %d / %d", idx, len(samples))

    X_arr = np.asarray(X, dtype=np.float32)
    y_arr = np.asarray(y, dtype=np.int32)

    X_train, X_val, y_train, y_val = train_test_split(
        X_arr, y_arr, test_size=0.2, random_state=42, stratify=y_arr if len(set(y_arr)) > 1 else None
    )

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(C=1.0, max_iter=1000, class_weight="balanced")),
        ]
    )
    pipeline.fit(X_train, y_train)

    val_probs = pipeline.predict_proba(X_val)[:, 1]
    val_preds = (val_probs >= 0.5).astype(int)
    acc = float(accuracy_score(y_val, val_preds))
    auc = float(roc_auc_score(y_val, val_probs)) if len(set(y_val)) > 1 else 0.0

    output_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"pipeline": pipeline, "feature_names": FEATURE_NAMES}, output_path)
    logger.info("Saved frozen-feature classifier to %s | Val Acc: %.3f | Val AUC: %.3f", output_path, acc, auc)
    return {"val_accuracy": acc, "val_auc": auc, "output_path": str(output_path)}


def main() -> None:
    parser = argparse.ArgumentParser(description="Train frozen-feature forensic classifier")
    parser.add_argument("--hf_dataset", type=str, default=None, help="Hugging Face dataset ID")
    parser.add_argument("--csv", type=Path, default=None, help="Local CSV path (image_path,label)")
    parser.add_argument("--max_samples", type=int, default=800)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("./models/frozen_forensic_head.joblib"),
        help="Output path for trained scikit-learn head",
    )
    args = parser.parse_args()

    if not args.hf_dataset and not args.csv:
        raise SystemExit("Provide either --hf_dataset or --csv")

    samples = load_from_csv(args.csv, args.max_samples) if args.csv else load_from_hf(args.hf_dataset, args.max_samples)
    train_and_save(samples, args.output)


if __name__ == "__main__":
    main()
