"""News claim verification endpoint."""

import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from models.database import NewsVerificationRecord, get_db
from models.schemas import NewsVerifyRequest, NewsVerifyResponse
from services.news_verifier import verify_news_claim_service
from services.url_extractor import ArticleFetchError, UnsafeURLError

logger = logging.getLogger("veridica.routes.news")
router = APIRouter(prefix="/api/news", tags=["news"])


@router.post("/verify", response_model=NewsVerifyResponse)
async def verify_news_endpoint(
    payload: NewsVerifyRequest,
    db: AsyncSession = Depends(get_db),
) -> NewsVerifyResponse:
    """Verify a news claim and/or article URL using live evidence retrieval."""
    try:
        result = await verify_news_claim_service(payload.claim, payload.url)
    except UnsafeURLError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ArticleFetchError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("News verification failed: %s", exc)
        raise HTTPException(
            status_code=500, detail="News verification failed due to an internal error."
        ) from exc

    record = NewsVerificationRecord(
        id=result.verification_id,
        submitted_claim=result.submitted_claim,
        submitted_url=result.submitted_url,
        verdict=result.verdict,
        claim_summary=result.claim_summary,
        detailed_analysis=result.detailed_analysis.model_dump(),
        supporting_evidence=result.supporting_evidence,
        contradictory_evidence=result.contradictory_evidence,
        sources=[s.model_dump() for s in result.sources],
        final_conclusion=result.final_conclusion,
        engine_version=result.engine_version,
    )
    db.add(record)
    await db.commit()

    return result
