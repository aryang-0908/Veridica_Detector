
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from verification_pipeline import collect_evidence


# ==========================================
# VERIDICA NEWS INTELLIGENCE API
# ==========================================

app = FastAPI(
    title="VERIDICA News Intelligence API",
    description="AI-powered news verification and evidence analysis system.",
    version="1.0.0"
)


# ==========================================
# CORS CONFIGURATION
# ==========================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict to frontend domain before production
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# REQUEST MODEL
# ==========================================

class VerificationRequest(BaseModel):

    claim: str = Field(
        ...,
        min_length=10,
        max_length=5000,
        description="News claim or statement to verify"
    )


# ==========================================
# ROOT ENDPOINT
# ==========================================

@app.get("/")
def home():

    return {
        "project": "VERIDICA",
        "module": "News Intelligence",
        "status": "running",
        "message": "Welcome to VERIDICA News Verification API"
    }


# ==========================================
# HEALTH CHECK
# ==========================================

@app.get("/health")
def health():

    return {
        "status": "healthy",
        "service": "VERIDICA News Intelligence"
    }


# ==========================================
# CLAIM VERIFICATION ENDPOINT
# ==========================================

@app.post("/verify")
async def verify_news(request: VerificationRequest):

    try:

        print("\nNew verification request received.")
        print("Claim:", request.claim)

        result = await collect_evidence(request.claim)

        return {
            "success": True,
            "project": "VERIDICA",
            "verification": result["verification"],
            "analysis": result["analysis"],
            "sources": result["sources"],
            "total_search_results": len(result["search_results"]),
            "extracted_sources": len(result["sources"])
        }

    except ValueError as error:

        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except Exception as error:

        print("Verification API error:", error)

        raise HTTPException(
            status_code=500,
            detail="Verification failed. Please try again."
        )
