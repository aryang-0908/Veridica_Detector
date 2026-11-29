# VERIDICA — Hackathon Pitch Slides

---

## Slide 1: Title
**VERIDICA**  
*See Beyond the Image. Verify Beyond the Headlines.*  
Unified Multi-Scale Image Forensics & Evidence-Grounded News Verification

---

## Slide 2: The Problem
- Modern misinformation pairs **manipulated or AI-generated visuals** with **false or out-of-context headlines**.
- **Gap 1 (Image Detectors):** Whole-image classifiers miss localized edits and return opaque scores without explaining *where* or admitting uncertainty.
- **Gap 2 (AI Chatbots):** General LLMs answer from stale memory and frequently hallucinate citations.

---

## Slide 3: Our Solution
One forensic workbench combining two verified pipelines:
1. **Image Forensics (`Smaug + 4x4 Spatial ELA`):** Global vision scan + 4x4 compression residual analysis + targeted local patch zoom-in (`1.2% – 98.8%` calibrated bounds).
2. **Source-Grounded Claim Verification (`Tavily + Gemini`):** SSRF-safe URL extraction, live public web retrieval, structured supporting vs. contradicting evidence breakdown.
3. **Audit-Ready Exports:** Timestamped ReportLab PDF dossiers with SHA-256 hashes, source URLs, and explicit limitations.

---

## Slide 4: Architecture & Live Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Three.js / React Three Fiber, Framer Motion (Netlify)
- **Backend:** Python, FastAPI, PyTorch (`abacusai/Smaug-AI-Image-Detector`), Pillow ELA, ReportLab, SQLite/SQLAlchemy
- **Search & Reasoning:** Tavily live search + Gemini structured evidence extraction

---

## Slide 5: Benchmark Evaluation (60 Labelled Items)

Evaluated end-to-end on `30` unseen test-split images (`eddyfox8812/ai-vs-real-2k-images`) and `30` labelled claims (`15 TRUE` / `15 FALSE`):

| Pipeline | Items | Correct | Accuracy | Precision | Recall | FP / FN | Median Latency |
|---|---:|---:|---:|---:|---:|---:|---:|
| **AI Image Detection** (`Smaug + 4x4 ELA`) | 30 | 28 | **93.3%** | 88.2% | 100.0% | 2 / 0 | 27.0 s (CPU) |
| **News Verification** (`Tavily + Gemini`) | 30 | 30 | **100.0%** | 100.0% | 100.0% | 0 / 0 | 6.1 s |
| **Total** | **60** | **58** | **96.7%** | — | — | **2 / 0** | — |

### Honest Takeaways & Limitations
- **2 False Positives on Real Photos (`IMG_REAL_04`, `IMG_REAL_06`):** `88.2%` AI precision shows real photos with heavy compression/post-processing can still trigger local patch alerts — which is why VERIDICA enforces calibrated bounds (`<= 98.8%`) and prints a limitations warning on every report.
- **CPU Latency (`27.0 s` median):** Multi-crop `439M` vision inference is slow on CPU (`6.2 s – 42.4 s`); moving to GPU or quantized ONNX brings this under `1–2 s`.
- **Claim Eval Scope:** Unambiguous factual claims scored `30/30` with `5–9` live sources each; ambiguous/breaking half-truths remain the main next benchmark expansion.

---

## Slide 6: Live Demo Flow
1. Upload/paste any image -> 4x4 ELA optical scan -> confidence + patch telemetry -> PDF report
2. Paste headline or article URL -> live source retrieval -> supporting vs. contradicting ledger -> PDF report

---

## Slide 7: Roadmap
- Visual ELA heatmap & patch bounding box overlay on uploaded photos
- Unified "Full Article Audit" (verify URL headline + lead image in one click)
- EXIF / C2PA provenance metadata checks & always-on GPU cloud deployment
