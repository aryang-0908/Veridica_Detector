---
title: VERIDICA API
emoji: 🔍
colorFrom: blue
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---

# VERIDICA Backend API

FastAPI service powering:
- **AI Image Detection**: `abacusai/Smaug-AI-Image-Detector` + 4x4 spatial Error Level Analysis (ELA)
- **News Claim Verification**: Live public source retrieval & cited analysis
- **Forensic PDF Reports**: ReportLab document exports

## Required Space Secrets / Variables
Configure these in **Space Settings -> Variables and secrets**:
- `GEMINI_API_KEY` (Secret)
- `TAVILY_API_KEY` (Secret)
- `CORS_ORIGINS` (Variable, default allows `https://veridicadetect.netlify.app`)
