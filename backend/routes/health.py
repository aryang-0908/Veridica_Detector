"""Health check endpoint."""

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from config import get_settings
from models.database import get_db
from models.schemas import HealthResponse
from services.image_detector import smaug_service
from services.source_search import active_search_provider_name

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check(db: AsyncSession = Depends(get_db)) -> HealthResponse:
    """Return service health, SMAUG readiness, and configuration diagnostics."""
    settings = get_settings()
    smaug_ready, smaug_msg = smaug_service.check_local_weights()

    db_status = "connected"
    try:
        await db.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    return HealthResponse(
        status="ok",
        service="VERIDICA API",
        version="1.0.0",
        smaug_model_id=settings.smaug_model_id,
        smaug_ready=smaug_ready,
        smaug_status_message=smaug_msg,
        llm_configured=bool(settings.gemini_api_key or settings.openai_api_key),
        search_provider=active_search_provider_name(),
        database_status=db_status,
    )
