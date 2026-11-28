"""Evidence-based news claim verification engine with live web search and LLM synthesis."""

import asyncio
import json
import logging
import os
import re
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from config import get_settings
from models.schemas import (
    DetailedClaimAnalysis,
    NewsVerdict,
    NewsVerifyResponse,
    SourceCredibilityItem,
)
from services.source_search import SearchHit, search_credible_sources
from services.url_extractor import ArticleFetchError, ExtractedArticle, UnsafeURLError, fetch_article_content

logger = logging.getLogger("veridica.news_verifier")

VALID_VERDICTS: set[str] = {
    "VERIFIED",
    "MOSTLY TRUE",
    "PARTIALLY TRUE",
    "MISLEADING",
    "FALSE",
    "UNVERIFIED",
    "INSUFFICIENT EVIDENCE",
}

LIMITATIONS_NOTICE = (
    "Automated verification relies on publicly accessible web sources retrieved at the time of "
    "analysis. Absence of evidence does not prove falsity. Always review the primary cited "
    "sources directly before making high-stakes editorial or legal decisions."
)


def _build_search_queries(claim_text: str, article: Optional[ExtractedArticle]) -> List[str]:
    """Generate focused search queries for corroborating and fact-checking a claim."""
    base = re.sub(r"\s+", " ", claim_text).strip()
    short_claim = base[:180]
    queries = [short_claim]
    if article and article.title and article.title.lower() not in base.lower():
        queries.append(article.title[:160])
    queries.append(f"{short_claim[:120]} fact check")
    return queries[:3]


def _synthesize_with_gemini(
    claim_text: str,
    article: Optional[ExtractedArticle],
    hits: List[SearchHit],
    verified_at: str,
) -> dict:
    from google import genai
    from google.genai import types

    settings = get_settings()
    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=25000),
    )

    sources_context = [
        {
            "index": idx,
            "source_name": h.source_name,
            "credibility_tier": h.credibility_tier,
            "title": h.title,
            "url": h.url,
            "published_date": h.published_date,
            "snippet": h.snippet[:600],
        }
        for idx, h in enumerate(hits)
    ]

    article_block = (
        f"Extracted Article Title: {article.title}\n"
        f"Extracted Article Domain: {article.domain}\n"
        f"Extracted Article Excerpt:\n{article.text[:2500]}\n"
        if article
        else "No external article URL provided or extracted."
    )

    prompt = f"""You are VERIDICA, a rigorous journalistic fact-checking analyst.
Investigate the submitted news claim strictly using ONLY the retrieved evidence below.
Current verification date/time (UTC): {verified_at}

CRITICAL RULES:
1. NEVER invent sources, URLs, quotations, or facts not present in the retrieved sources.
2. NEVER classify a claim as FALSE simply because no information was found. If evidence is lacking or inconclusive, use "INSUFFICIENT EVIDENCE" or "UNVERIFIED".
3. Distinguish verified facts, allegations, and missing context.
4. Return valid JSON matching the exact schema requested.

Submitted Claim:
{claim_text}

{article_block}

Retrieved Web Sources:
{json.dumps(sources_context, indent=2)}

Return a JSON object with these exact keys:
- "verdict": one of ["VERIFIED", "MOSTLY TRUE", "PARTIALLY TRUE", "MISLEADING", "FALSE", "UNVERIFIED", "INSUFFICIENT EVIDENCE"]
- "claim_summary": string
- "what_claim_says": string
- "what_evidence_establishes": string
- "correct_parts": list of strings
- "incorrect_parts": list of strings
- "missing_context": list of strings
- "sub_claims": list of strings
- "supporting_evidence": list of strings (citing source_name)
- "contradictory_evidence": list of strings (citing source_name)
- "source_assessments": list of objects with keys: "index" (int matching retrieved source index), "relevance" (string), "stance" ("supports" | "contradicts" | "contextualizes")
- "final_conclusion": string
"""

    candidate_models = []
    for m in [settings.gemini_model, "gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.5-flash"]:
        if m and m not in candidate_models:
            candidate_models.append(m)

    last_exc: Optional[Exception] = None
    for model_name in candidate_models:
        try:
            cfg_kwargs: dict = {
                "response_mime_type": "application/json",
                "temperature": 0.1,
            }
            if "lite" not in model_name.lower():
                cfg_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)

            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(**cfg_kwargs),
            )
            return json.loads(response.text)
        except Exception as exc:
            last_exc = exc
            logger.warning("Gemini model '%s' failed (%s); trying next candidate.", model_name, exc)

    assert last_exc is not None
    raise last_exc


def _synthesize_with_openai(
    claim_text: str,
    article: Optional[ExtractedArticle],
    hits: List[SearchHit],
    verified_at: str,
) -> dict:
    from openai import OpenAI

    settings = get_settings()
    client = OpenAI(api_key=settings.openai_api_key)

    sources_context = [
        {
            "index": idx,
            "source_name": h.source_name,
            "credibility_tier": h.credibility_tier,
            "title": h.title,
            "url": h.url,
            "published_date": h.published_date,
            "snippet": h.snippet[:600],
        }
        for idx, h in enumerate(hits)
    ]

    article_block = (
        f"Extracted Article Title: {article.title}\nExcerpt:\n{article.text[:2500]}"
        if article
        else "No external article URL provided."
    )

    prompt = f"""You are VERIDICA, a rigorous journalistic fact-checking analyst.
Investigate the claim strictly using ONLY the retrieved sources below.
Verification timestamp: {verified_at}
Rules: Never invent URLs or facts. Never mark FALSE just because no evidence was found (use UNVERIFIED or INSUFFICIENT EVIDENCE).
Claim: {claim_text}
{article_block}
Retrieved Sources: {json.dumps(sources_context)}
Return JSON with keys: verdict, claim_summary, what_claim_says, what_evidence_establishes, correct_parts, incorrect_parts, missing_context, sub_claims, supporting_evidence, contradictory_evidence, source_assessments (list of {{index, relevance, stance}}), final_conclusion."""

    completion = client.chat.completions.create(
        model=settings.openai_model,
        response_format={"type": "json_object"},
        temperature=0.1,
        messages=[{"role": "user", "content": prompt}],
    )
    return json.loads(completion.choices[0].message.content or "{}")


def _deterministic_synthesis(
    claim_text: str,
    article: Optional[ExtractedArticle],
    hits: List[SearchHit],
) -> dict:
    """Honest fallback when no LLM API key is configured, grounded strictly in retrieved sources."""
    if not hits:
        return {
            "verdict": "INSUFFICIENT EVIDENCE",
            "claim_summary": claim_text,
            "what_claim_says": claim_text,
            "what_evidence_establishes": (
                "No corroborating or contradicting public web sources were retrieved for this query."
            ),
            "correct_parts": [],
            "incorrect_parts": [],
            "missing_context": [
                "No external search matches were returned; absence of evidence does not prove falsity."
            ],
            "sub_claims": [claim_text],
            "supporting_evidence": [],
            "contradictory_evidence": [],
            "source_assessments": [],
            "final_conclusion": (
                "Insufficient evidence was retrieved to confirm or refute this claim. "
                "Please verify against primary official sources or configure an LLM API key for deeper synthesis."
            ),
        }

    supporting = [
        f"{h.source_name}: {h.snippet[:220]}"
        for h in hits[:4]
        if h.snippet
    ]
    assessments = [
        {
            "index": idx,
            "relevance": "Retrieved via live web search for claim terms",
            "stance": "contextualizes",
        }
        for idx in range(len(hits))
    ]
    return {
        "verdict": "UNVERIFIED",
        "claim_summary": article.title if article and claim_text == article.title else claim_text,
        "what_claim_says": claim_text,
        "what_evidence_establishes": (
            f"Live web search retrieved {len(hits)} public source(s) related to the claim. "
            "Review the cited sources below directly; automated deep LLM synthesis is inactive "
            "because no GEMINI_API_KEY or OPENAI_API_KEY is configured."
        ),
        "correct_parts": [],
        "incorrect_parts": [],
        "missing_context": [
            "Automated stance classification requires GEMINI_API_KEY or OPENAI_API_KEY in .env."
        ],
        "sub_claims": [claim_text],
        "supporting_evidence": supporting,
        "contradictory_evidence": [],
        "source_assessments": assessments,
        "final_conclusion": (
            f"Retrieved {len(hits)} relevant source(s), but the claim remains UNVERIFIED pending "
            "full primary-source review or LLM-assisted cross-examination."
        ),
    }


async def verify_news_claim_service(
    claim: Optional[str],
    url: Optional[str],
) -> NewsVerifyResponse:
    """Execute the full news verification pipeline."""
    settings = get_settings()
    extracted_article: Optional[ExtractedArticle] = None

    if url:
        try:
            extracted_article = await fetch_article_content(url)
        except (UnsafeURLError, ArticleFetchError) as exc:
            if not claim:
                raise
            logger.warning("Optional URL fetch failed (%s); continuing with claim text.", exc)

    effective_claim = claim or (
        f"{extracted_article.title}. {extracted_article.description}".strip(". ")
        if extracted_article
        else ""
    )
    if not effective_claim:
        raise ValueError("Please provide a news claim or a valid accessible article URL.")

    verified_at = datetime.now(timezone.utc).isoformat()

    # Prefer the uploaded VERIDICA News Engine (Crawl4AI + Tavily + Gemini) when explicitly enabled
    # (On Windows with Application Control / DNS restrictions, built-in Tavily+Gemini runs in ~12s without timeouts)
    news_engine_dir = Path(__file__).resolve().parent.parent / "news_engine"
    use_crawl4ai = os.getenv("USE_CRAWL4AI_PIPELINE", "false").lower() == "true"
    if use_crawl4ai and settings.tavily_api_key and settings.gemini_api_key and news_engine_dir.exists():
        try:
            os.environ["TAVILY_API_KEY"] = settings.tavily_api_key
            os.environ["GEMINI_API_KEY"] = settings.gemini_api_key
            os.environ["GEMINI_MODEL"] = settings.gemini_model
            if str(news_engine_dir) not in sys.path:
                sys.path.insert(0, str(news_engine_dir))
            from verification_pipeline import collect_evidence  # type: ignore

            ne_out = await collect_evidence(effective_claim)
            ver = ne_out.get("verification", {})
            analysis_meta = ne_out.get("analysis", {})
            raw_sources = ne_out.get("sources", [])

            verdict_map: dict[str, NewsVerdict] = {
                "VERIFIED": "VERIFIED",
                "PARTIALLY SUPPORTED": "PARTIALLY TRUE",
                "CONTRADICTED": "FALSE",
                "CONFLICTING EVIDENCE": "MISLEADING",
                "UNVERIFIED": "UNVERIFIED",
            }
            mapped_verdict: NewsVerdict = verdict_map.get(
                str(ver.get("verdict", "UNVERIFIED")).upper(), "UNVERIFIED"
            )

            supp_urls = {
                s.get("source_url", "") for s in ver.get("supporting_evidence", []) if isinstance(s, dict)
            }
            contra_urls = {
                s.get("source_url", "") for s in ver.get("contradicting_evidence", []) if isinstance(s, dict)
            }

            sources_mapped: List[SourceCredibilityItem] = []
            for src in raw_sources:
                s_url = src.get("url", "")
                if not s_url:
                    continue
                stance: str = "contextualizes"
                if s_url in supp_urls:
                    stance = "supports"
                elif s_url in contra_urls:
                    stance = "contradicts"
                sources_mapped.append(
                    SourceCredibilityItem(
                        source_name=src.get("domain") or src.get("source_type") or "Web Source",
                        article_title=src.get("title") or s_url,
                        publication_date=src.get("published_date"),
                        url=s_url,
                        domain=src.get("domain") or "",
                        credibility_tier=f"{src.get('credibility_label', 'Source')} ({src.get('credibility_score', 0)}/100)",
                        relevance=f"Relevance score: {src.get('relevance_score', 0)}/100",
                        stance=stance,  # type: ignore
                        excerpt=str(src.get("content") or "")[:360] or "Extracted source content.",
                    )
                )

            supp_list = [
                f"{item.get('source_title', 'Source')}: {item.get('finding', '')}"
                for item in ver.get("supporting_evidence", [])
                if isinstance(item, dict)
            ]
            contra_list = [
                f"{item.get('source_title', 'Source')}: {item.get('finding', '')}"
                for item in ver.get("contradicting_evidence", [])
                if isinstance(item, dict)
            ]
            limitations_list = [str(x) for x in ver.get("limitations", [])]

            detailed_ne = DetailedClaimAnalysis(
                what_claim_says=str(ver.get("original_claim") or effective_claim),
                what_evidence_establishes=str(ver.get("summary") or ""),
                correct_parts=supp_list[:6],
                incorrect_parts=contra_list[:6],
                missing_context=limitations_list[:6],
                sub_claims=[str(x) for x in analysis_meta.get("sub_claims", [effective_claim])][:8]
                if isinstance(analysis_meta, dict)
                else [effective_claim],
            )

            if not sources_mapped and mapped_verdict == "UNVERIFIED":
                raise RuntimeError("news_engine extracted 0 sources; falling back to built-in Tavily+Gemini verifier.")

            return NewsVerifyResponse(
                verification_id=str(uuid.uuid4()),
                submitted_claim=effective_claim,
                submitted_url=url,
                extracted_article_title=extracted_article.title if extracted_article else None,
                verdict=mapped_verdict,
                claim_summary=str(ver.get("summary") or effective_claim),
                detailed_analysis=detailed_ne,
                supporting_evidence=supp_list[:10],
                contradictory_evidence=contra_list[:10],
                sources=sources_mapped,
                final_conclusion=f"{ver.get('summary', '')} (Pipeline confidence: {ver.get('confidence', 0)}%)",
                verified_at=verified_at,
                engine_version=f"VERIDICA-NewsEngine ({settings.gemini_model} + Tavily + Crawl4AI)",
                limitations_notice=LIMITATIONS_NOTICE,
            )
        except Exception as exc:
            logger.warning("Uploaded news_engine pipeline failed (%s); falling back to built-in verifier.", exc)

    queries = _build_search_queries(effective_claim, extracted_article)
    hits = await search_credible_sources(queries, max_per_query=5)

    engine_version = "Veridica-Evidence-v1.0"
    if settings.gemini_api_key:
        try:
            synthesis = await asyncio.to_thread(
                _synthesize_with_gemini, effective_claim, extracted_article, hits, verified_at
            )
            engine_version = f"Veridica-Evidence-v1.0 ({settings.gemini_model})"
        except Exception as exc:
            logger.exception("Gemini synthesis failed; falling back to deterministic synthesis: %s", exc)
            synthesis = _deterministic_synthesis(effective_claim, extracted_article, hits)
    elif settings.openai_api_key:
        try:
            synthesis = await asyncio.to_thread(
                _synthesize_with_openai, effective_claim, extracted_article, hits, verified_at
            )
            engine_version = f"Veridica-Evidence-v1.0 ({settings.openai_model})"
        except Exception as exc:
            logger.exception("OpenAI synthesis failed; falling back to deterministic synthesis: %s", exc)
            synthesis = _deterministic_synthesis(effective_claim, extracted_article, hits)
    else:
        synthesis = _deterministic_synthesis(effective_claim, extracted_article, hits)

    raw_verdict = str(synthesis.get("verdict", "UNVERIFIED")).upper().strip()
    verdict: NewsVerdict = raw_verdict if raw_verdict in VALID_VERDICTS else "UNVERIFIED"  # type: ignore

    # Map assessments strictly to actually retrieved hits (never allow fabricated URLs)
    assessment_map = {}
    for item in synthesis.get("source_assessments", []):
        if isinstance(item, dict) and isinstance(item.get("index"), int):
            assessment_map[item["index"]] = item

    sources_out: List[SourceCredibilityItem] = []
    for idx, hit in enumerate(hits):
        meta = assessment_map.get(idx, {})
        stance = meta.get("stance", "contextualizes")
        if stance not in ("supports", "contradicts", "contextualizes"):
            stance = "contextualizes"
        sources_out.append(
            SourceCredibilityItem(
                source_name=hit.source_name,
                article_title=hit.title,
                publication_date=hit.published_date,
                url=hit.url,
                domain=hit.domain,
                credibility_tier=hit.credibility_tier,
                relevance=str(meta.get("relevance") or "Relevant to submitted claim"),
                stance=stance,
                excerpt=hit.snippet[:360] or "No excerpt available.",
            )
        )

    detailed = DetailedClaimAnalysis(
        what_claim_says=str(synthesis.get("what_claim_says") or effective_claim),
        what_evidence_establishes=str(
            synthesis.get("what_evidence_establishes")
            or "See retrieved sources for established context."
        ),
        correct_parts=[str(x) for x in synthesis.get("correct_parts", [])][:8],
        incorrect_parts=[str(x) for x in synthesis.get("incorrect_parts", [])][:8],
        missing_context=[str(x) for x in synthesis.get("missing_context", [])][:8],
        sub_claims=[str(x) for x in synthesis.get("sub_claims", [effective_claim])][:8],
    )

    return NewsVerifyResponse(
        verification_id=str(uuid.uuid4()),
        submitted_claim=effective_claim,
        submitted_url=url,
        extracted_article_title=extracted_article.title if extracted_article else None,
        verdict=verdict,
        claim_summary=str(synthesis.get("claim_summary") or effective_claim),
        detailed_analysis=detailed,
        supporting_evidence=[str(x) for x in synthesis.get("supporting_evidence", [])][:10],
        contradictory_evidence=[str(x) for x in synthesis.get("contradictory_evidence", [])][:10],
        sources=sources_out,
        final_conclusion=str(
            synthesis.get("final_conclusion")
            or "Review the retrieved sources above for complete verification context."
        ),
        verified_at=verified_at,
        engine_version=engine_version,
        limitations_notice=LIMITATIONS_NOTICE,
    )
