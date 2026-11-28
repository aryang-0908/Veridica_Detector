"""PDF report generation endpoints."""

import uuid

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from models.database import ReportRecord, get_db
from models.schemas import ImageReportRequest, NewsVerifyResponse
from services.pdf_generator import generate_image_report_pdf, generate_news_report_pdf

router = APIRouter(prefix="/api/report", tags=["reports"])


@router.post("/image")
async def create_image_report(
    payload: ImageReportRequest,
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Generate and stream a downloadable PDF report for image analysis."""
    pdf_bytes = generate_image_report_pdf(payload)
    report_id = str(uuid.uuid4())
    filename = f"VERIDICA_Image_Report_{(payload.analysis_id or report_id)[:8]}.pdf"

    db.add(
        ReportRecord(
            id=report_id,
            analysis_id=payload.analysis_id or "adhoc",
            report_type="image",
            filename=filename,
        )
    )
    await db.commit()

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/news")
async def create_news_report(
    payload: NewsVerifyResponse,
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Generate and stream a downloadable PDF report for news verification."""
    pdf_bytes = generate_news_report_pdf(payload)
    report_id = str(uuid.uuid4())
    filename = f"VERIDICA_News_Report_{payload.verification_id[:8]}.pdf"

    db.add(
        ReportRecord(
            id=report_id,
            analysis_id=payload.verification_id,
            report_type="news",
            filename=filename,
        )
    )
    await db.commit()

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
