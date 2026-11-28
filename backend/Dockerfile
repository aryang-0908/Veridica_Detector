# Hugging Face Spaces Docker deployment for VERIDICA Backend
FROM python:3.12-slim

WORKDIR /app

# System dependencies for Pillow / ReportLab
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libjpeg62-turbo-dev \
    zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Create writable directories for SQLite DB & Hugging Face model cache
RUN mkdir -p /app/models/cache /app/reports && chmod -R 777 /app /app/models /app/reports

ENV PORT=7860
ENV HOST=0.0.0.0
ENV HF_HOME=/app/models/cache
ENV MODEL_CACHE_DIR=/app/models/cache
ENV AUTO_DOWNLOAD_SMAUG=true
ENV APP_ENV=production

EXPOSE 7860

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-7860}"]
