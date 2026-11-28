"""Image authenticity detection endpoint."""

import asyncio
import logging
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from config import get_settings
from models.database import ImageAnalysisRecord, get_db
from models.schemas import ImageAnalysisResponse, ImageTechnicalDetails
from services.image_detector import (
    InvalidImageError,
    ModelNotDownloadedError,
    smaug_service,
)

logger = logging.getLogger("veridica.routes.image")
router = APIRouter(prefix="/api/image", tags=["image"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


@router.post("/analyze", response_model=ImageAnalysisResponse)
async def analyze_image_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
) -> ImageAnalysisResponse:
    """Analyze an uploaded image using the SMAUG AI image detector."""
    settings = get_settings()
    original_name = Path(file.filename or "upload.png").name
    ext = Path(original_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file extension. Please upload a JPG, JPEG, PNG, or WEBP image.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(raw_bytes) > settings.max_image_size_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Image exceeds the maximum allowed size of {settings.max_image_size_mb} MB.",
        )

    tmp_dir = Path(tempfile.gettempdir()) / "veridica_uploads"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    tmp_path = tmp_dir / f"{uuid.uuid4()}{ext}"

    try:
        tmp_path.write_bytes(raw_bytes)
        output = await asyncio.to_thread(smaug_service.analyze, tmp_path, raw_bytes)
    except InvalidImageError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ModelNotDownloadedError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Unexpected error during image analysis: %s", exc)
        raise HTTPException(
            status_code=500, detail="Failed to analyze image due to an internal error."
        ) from exc
    finally:
        if not settings.store_uploaded_images and tmp_path.exists():
            try:
                tmp_path.unlink()
            except OSError:
                pass

    analysis_id = str(uuid.uuid4())
    analyzed_at = datetime.now(timezone.utc).isoformat()

    tech_details = ImageTechnicalDetails(
        width=output.width,
        height=output.height,
        format=output.image_format,
        color_mode=output.color_mode,
        file_size_bytes=len(raw_bytes),
        sha256_prefix=output.sha256_prefix,
        inference_device=output.inference_device,
        inference_time_ms=round(output.inference_time_ms, 2),
        preprocessing="Multi-scale: global 576px->528px crops + overlapping 2x2/center patches + 4x4 ELA",
        global_ai_probability=output.global_ai_probability,
        peak_patch_ai_probability=output.peak_patch_ai_probability,
        ela_anomaly_score=output.ela_anomaly_score,
        localized_manipulation_flagged=output.localized_manipulation_flagged,
        patches_analyzed=output.patches_analyzed,
    )

    record = ImageAnalysisRecord(
        id=analysis_id,
        filename=original_name,
        file_size_bytes=len(raw_bytes),
        mime_type=file.content_type or f"image/{output.image_format.lower()}",
        image_width=output.width,
        image_height=output.height,
        classification=output.classification,
        confidence_score=output.confidence_score,
        ai_generated_probability=output.ai_generated_probability,
        real_image_probability=output.real_image_probability,
        authenticity_assessment=output.authenticity_assessment,
        detection_explanation=output.detection_explanation,
        model_name=output.model_name,
        model_version=output.model_version,
        technical_details=tech_details.model_dump(),
    )
    db.add(record)
    await db.commit()

    return ImageAnalysisResponse(
        analysis_id=analysis_id,
        filename=original_name,
        classification=output.classification,  # type: ignore
        confidence_score=output.confidence_score,
        ai_generated_probability=output.ai_generated_probability,
        real_image_probability=output.real_image_probability,
        authenticity_assessment=output.authenticity_assessment,
        detection_explanation=output.detection_explanation,
        limitations_notice=output.limitations_notice,
        model_name=output.model_name,
        model_version=output.model_version,
        analyzed_at=analyzed_at,
        technical_details=tech_details,
    )
