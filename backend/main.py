"""FastAPI application entrypoint for VERIDICA."""

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from slowapi.util import get_remote_address

from config import get_settings
from models.database import init_db
from routes import health, image, news, report

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)

settings = get_settings()
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=[f"{settings.rate_limit_per_minute}/minute"],
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize database tables and pre-warm (or auto-download in cloud) SMAUG."""
    await init_db()
    from services.image_detector import smaug_service

    ready, _ = smaug_service.check_local_weights()
    if ready or settings.auto_download_smaug:
        asyncio.create_task(asyncio.to_thread(smaug_service._ensure_loaded))
    yield


app = FastAPI(
    title="VERIDICA API",
    description="AI-Powered Image Detection & Evidence-Based News Verification Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(image.router)
app.include_router(news.router)
app.include_router(report.router)


@app.get("/")
async def root_status():
    """Root health endpoint required for Hugging Face Docker Space readiness."""
    return {
        "service": "VERIDICA API",
        "status": "ok",
        "health_endpoint": "/api/health",
    }
