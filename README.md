# VERIDICA

**In an era where a single synthetic image or fabricated headline can shatter trust, fuel panic, and rewrite reality before the truth has a chance to speak, VERIDICA gives every citizen, journalist, and investigator the power to see beyond manipulated pixels and verify every claim against real evidence.**

[![License: MIT](https://img.shields.io/badge/License-MIT-cyan.svg)](LICENSE)

---

## 1. Problem & Solution

### The Real-World Problem
Modern misinformation rarely arrives as plain text alone—it pairs **AI-generated or subtly edited images** (deepfakes, object removal, generative inpainting) with **emotionally charged, out-of-context headlines**.
- Everyday people, students, and small newsrooms lack accessible tools to verify whether a viral photo is authentic or subtly altered.
- Most existing AI detectors output a single opaque "100% Fake / 100% Real" guess without explaining *where* manipulation occurred or acknowledging model uncertainty.
- Fact-checking a breaking headline manually requires cross-referencing multiple government, academic, and news sources—which takes far longer than viral misinformation takes to spread.

### The VERIDICA Solution
**VERIDICA** unifies **visual forensics** and **evidence-based claim verification** into one transparent, production-oriented platform:
- **Multi-Scale AI Image Identifier:** Combines **`abacusai/Smaug-AI-Image-Detector`** (`439M`-parameter EmbeddingGemma-2 vision backbone) with an **8-crop overlapping local patch scan** and **4×4 Spatial Error Level Analysis (ELA)** to catch both full AI-generated images and **minor/localized edits**. Confidence scores are calibrated to **`1.2%–98.8%`** (never claiming `100%` certainty).
- **Evidence-First News Verification:** Safely extracts public article content (with SSRF protections), queries live credible sources (official `.gov`/`.edu` sites, wire news, and fact-checkers), and synthesizes a structured verdict without fabricating URLs or citations.
- **Downloadable Forensic PDF Reports:** Generates presentation-ready, timestamped ReportLab PDF reports for both image analyses and news verifications.

---

## 2. Tech Stack & System Architecture

![VERIDICA System Architecture and Tech Stack](docs/architecture-diagram.png)

### Tech Stack Overview
- **Frontend (Netlify):** React 19, TypeScript, Vite, Tailwind CSS, Three.js / React Three Fiber (3D forensic intro), Framer Motion, React Dropzone, Axios, Lucide React
- **Backend (Hugging Face Spaces):** Python, FastAPI, Uvicorn, Pydantic v2, SlowAPI (rate limiting), ReportLab (PDF generation)
- **AI & Visual Forensics:** `abacusai/Smaug-AI-Image-Detector`, PyTorch, Hugging Face Transformers & Hub, Sentence-Transformers, Torchvision, Pillow, NumPy, scikit-learn
- **News & Evidence Pipeline:** SSRF-safe `httpx` + BeautifulSoup article extractor, live web search (DuckDuckGo / Wikipedia / Tavily / Serper), Gemini / OpenAI LLM synthesis
- **Database:** Async SQLAlchemy with SQLite (PostgreSQL-ready via `DATABASE_URL`)

---

## 3. Repository Hygiene & Essential Files

- **`.gitignore`**: Prevents accidentally pushing `node_modules/`, `.venv/`, `__pycache__/`, build artifacts (`dist/`), SQLite databases (`*.db`), cached model weights (`backend/models/cache/`), or `.env` files with API keys.
- **`.env.example`**: Lists all required and optional environment variables with safe dummy/default values.
- **Dependency Files**:
  - Frontend: [`frontend/package.json`](frontend/package.json) (`npm install`)
  - Backend: [`backend/requirements.txt`](backend/requirements.txt) (`pip install -r requirements.txt`)
- **`LICENSE`**: Open-source **MIT License** ([`LICENSE`](LICENSE)).

---

## 4. Local Setup

### 1. Environment Variables
```bash
cp .env.example .env
```
Add optional keys in `.env` (`GEMINI_API_KEY` or `OPENAI_API_KEY` for full LLM news synthesis; `TAVILY_API_KEY` or `SERPER_API_KEY` for commercial search APIs—otherwise live DuckDuckGo/Wikipedia search is used automatically).

### 2. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python download_smaug.py
python -m uvicorn main:app --reload --port 8000
```

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 5. Benchmark Evaluation (60 Labelled Items)

Reproducible evaluation run via [`backend/eval/run_eval.py`](backend/eval/run_eval.py) with raw per-item outputs saved in [`backend/eval/eval_results.json`](backend/eval/eval_results.json):

- **Image Dataset:** `30` unseen test-split images (`15` AI-generated, `15` Real) from `eddyfox8812/ai-vs-real-2k-images` (`test` split)
- **Claims Dataset:** `30` labelled factual claims (`15` True, `15` False) in [`backend/eval/claims_dataset.json`](backend/eval/claims_dataset.json) evaluated against live Tavily web search + Gemini synthesis

| Benchmark Split | Items | Correct | Accuracy | Precision (Pos) | Recall (Pos) | FP / FN | Median Latency |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Image Forensics** (`Smaug + 4x4 ELA`) | 30 | 28 | **93.3%** | 88.2% | 100.0% | 2 / 0 | 27,001 ms (CPU) |
| **News Claim Verification** (`Tavily + Gemini`) | 30 | 30 | **100.0%** | 100.0% | 100.0% | 0 / 0 | 6,135 ms |
| **Combined Total** | **60** | **58** | **96.7%** | — | — | **2 / 0** | — |

### Honest Failure Modes & Limitations Observed
- **Real-Image False Positives (`2 / 15`):** Two real photographs (`IMG_REAL_04` at `91.4%` AI probability and `IMG_REAL_06` at `59.6%` global / `98.4%` local patch confidence) were misclassified as `LIKELY AI-GENERATED`, pulling AI precision down to **88.2%**. Heavy post-processing, recompression, or unusual textures in real photos can trigger local patch false positives.
- **CPU Inference Latency (`27.0 s` median):** Running multi-crop Smaug inference (`439M` parameters + overlapping local patches) on CPU took `6.2 s – 42.4 s` per image (`27.0 s` median). GPU inference or INT8/ONNX quantization is needed for sub-second image turnaround at scale.
- **Controlled Claim Scope (`30 / 30`):** The 30-claim eval tests unambiguous `TRUE` and `FALSE` factual claims (`5–9` live sources retrieved per claim). Subtle real-world clickbait, half-truths, or breaking-news rumors with conflicting early reporting are harder and expected to yield lower accuracy and more `PARTIALLY TRUE` / `INSUFFICIENT EVIDENCE` outcomes.

```bash
python backend/eval/run_eval.py
```
