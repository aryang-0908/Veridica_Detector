"""Pydantic request and response schemas for VERIDICA API."""

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, model_validator


ImageClassification = Literal[
    "LIKELY AUTHENTIC",
    "LIKELY AI-GENERATED",
    "UNCERTAIN / INCONCLUSIVE",
]

NewsVerdict = Literal[
    "VERIFIED",
    "MOSTLY TRUE",
    "PARTIALLY TRUE",
    "MISLEADING",
    "FALSE",
    "UNVERIFIED",
    "INSUFFICIENT EVIDENCE",
]


class ImageTechnicalDetails(BaseModel):
    """Technical metadata and inference details for an image analysis."""

    width: int
    height: int
    format: str
    color_mode: str
    file_size_bytes: int
    sha256_prefix: str
    inference_device: str
    inference_time_ms: float
    preprocessing: str
    global_ai_probability: Optional[float] = None
    peak_patch_ai_probability: Optional[float] = None
    ela_anomaly_score: Optional[float] = None
    localized_manipulation_flagged: bool = False
    patches_analyzed: int = 1


class ImageAnalysisResponse(BaseModel):
    """Response payload for POST /api/image/analyze."""

    analysis_id: str
    filename: str
    classification: ImageClassification
    confidence_score: float = Field(..., ge=0.0, le=100.0)
    ai_generated_probability: Optional[float] = Field(None, ge=0.0, le=100.0)
    real_image_probability: Optional[float] = Field(None, ge=0.0, le=100.0)
    authenticity_assessment: str
    detection_explanation: str
    limitations_notice: str
    model_name: str
    model_version: str
    analyzed_at: str
    technical_details: ImageTechnicalDetails


class ImageReportRequest(BaseModel):
    """Request payload for POST /api/report/image."""

    analysis_id: Optional[str] = None
    filename: str
    classification: ImageClassification
    confidence_score: float
    ai_generated_probability: Optional[float] = None
    real_image_probability: Optional[float] = None
    authenticity_assessment: str
    detection_explanation: str
    limitations_notice: str
    model_name: str
    model_version: str
    analyzed_at: str
    technical_details: ImageTechnicalDetails
    image_data_url: Optional[str] = Field(
        None,
        description="Optional base64 data URL of the analyzed image to embed in the PDF.",
    )


class NewsVerifyRequest(BaseModel):
    """Request payload for POST /api/news/verify."""

    claim: Optional[str] = Field(None, max_length=5000)
    url: Optional[str] = Field(None, max_length=2048)

    @model_validator(mode="after")
    def validate_claim_or_url(self) -> "NewsVerifyRequest":
        claim_clean = (self.claim or "").strip()
        url_clean = (self.url or "").strip()
        if not claim_clean and not url_clean:
            raise ValueError("Please provide a news claim, a valid article URL, or both.")
        self.claim = claim_clean or None
        self.url = url_clean or None
        return self


class SourceCredibilityItem(BaseModel):
    """Credibility and relevance assessment for a retrieved source."""

    source_name: str
    article_title: str
    publication_date: Optional[str] = None
    url: str
    domain: str
    credibility_tier: str
    relevance: str
    stance: Literal["supports", "contradicts", "contextualizes"]
    excerpt: str


class DetailedClaimAnalysis(BaseModel):
    """Structured breakdown of the investigated claim."""

    what_claim_says: str
    what_evidence_establishes: str
    correct_parts: List[str]
    incorrect_parts: List[str]
    missing_context: List[str]
    sub_claims: List[str]


class NewsVerifyResponse(BaseModel):
    """Response payload for POST /api/news/verify."""

    verification_id: str
    submitted_claim: str
    submitted_url: Optional[str] = None
    extracted_article_title: Optional[str] = None
    verdict: NewsVerdict
    claim_summary: str
    detailed_analysis: DetailedClaimAnalysis
    supporting_evidence: List[str]
    contradictory_evidence: List[str]
    sources: List[SourceCredibilityItem]
    final_conclusion: str
    verified_at: str
    engine_version: str
    limitations_notice: str


class HealthResponse(BaseModel):
    """Response payload for GET /api/health."""

    status: str
    service: str
    version: str
    smaug_model_id: str
    smaug_ready: bool
    smaug_status_message: str
    llm_configured: bool
    search_provider: str
    database_status: str
