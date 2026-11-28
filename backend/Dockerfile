# Hugging Face Spaces Docker deployment for VERIDICA Backend
FROM python:3.12-slim

# System dependencies for Pillow / ReportLab
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libjpeg62-turbo-dev \
    zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

# Create non-root UID 1000 user (Hugging Face Spaces container standard)
RUN useradd -m -u 1000 user
USER user

ENV HOME=/home/user \
    VIRTUAL_ENV=/home/user/venv \
    PATH=/home/user/venv/bin:$PATH \
    PORT=7860 \
    HOST=0.0.0.0 \
    HF_HOME=/home/user/app/models/cache \
    MODEL_CACHE_DIR=/home/user/app/models/cache \
    AUTO_DOWNLOAD_SMAUG=true \
    APP_ENV=production \
    CORS_ORIGINS="https://veridicadetect.netlify.app,http://localhost:5173,http://127.0.0.1:5173"

WORKDIR /home/user/app

RUN python -m venv /home/user/venv

COPY --chown=user requirements.txt ./requirements.txt

# Pre-install CPU-only PyTorch so pip skips ~2.5 GB of unused CUDA packages
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu && \
    pip install --no-cache-dir -r requirements.txt

COPY --chown=user . .

RUN mkdir -p /home/user/app/models/cache /home/user/app/reports

EXPOSE 7860

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-7860}"]
