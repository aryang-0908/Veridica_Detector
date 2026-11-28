"""Async SQLAlchemy database setup and ORM models (SQLite default, PostgreSQL ready)."""

from datetime import datetime, timezone
from typing import AsyncGenerator

from sqlalchemy import DateTime, Float, JSON, String, Text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from config import get_settings


class Base(DeclarativeBase):
    """Base ORM class."""


class ImageAnalysisRecord(Base):
    """Persisted metadata and results for image authenticity analyses."""

    __tablename__ = "image_analyses"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    filename: Mapped[str] = mapped_column(String(255))
    file_size_bytes: Mapped[int]
    mime_type: Mapped[str] = mapped_column(String(64))
    image_width: Mapped[int]
    image_height: Mapped[int]
    classification: Mapped[str] = mapped_column(String(64))
    confidence_score: Mapped[float] = mapped_column(Float)
    ai_generated_probability: Mapped[float | None] = mapped_column(Float, nullable=True)
    real_image_probability: Mapped[float | None] = mapped_column(Float, nullable=True)
    authenticity_assessment: Mapped[str] = mapped_column(Text)
    detection_explanation: Mapped[str] = mapped_column(Text)
    model_name: Mapped[str] = mapped_column(String(255))
    model_version: Mapped[str] = mapped_column(String(128))
    technical_details: Mapped[dict] = mapped_column(JSON, default=dict)


class NewsVerificationRecord(Base):
    """Persisted metadata and results for news claim verifications."""

    __tablename__ = "news_verifications"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    submitted_claim: Mapped[str] = mapped_column(Text)
    submitted_url: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    verdict: Mapped[str] = mapped_column(String(64))
    claim_summary: Mapped[str] = mapped_column(Text)
    detailed_analysis: Mapped[dict] = mapped_column(JSON, default=dict)
    supporting_evidence: Mapped[list] = mapped_column(JSON, default=list)
    contradictory_evidence: Mapped[list] = mapped_column(JSON, default=list)
    sources: Mapped[list] = mapped_column(JSON, default=list)
    final_conclusion: Mapped[str] = mapped_column(Text)
    engine_version: Mapped[str] = mapped_column(String(128))


class ReportRecord(Base):
    """Metadata for generated PDF forensic reports."""

    __tablename__ = "report_metadata"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    analysis_id: Mapped[str] = mapped_column(String(64), index=True)
    report_type: Mapped[str] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    filename: Mapped[str] = mapped_column(String(255))


settings = get_settings()
engine = create_async_engine(settings.database_url, echo=False, future=True)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


async def init_db() -> None:
    """Create database tables if they do not exist."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency yielding an async database session."""
    async with AsyncSessionLocal() as session:
        yield session
