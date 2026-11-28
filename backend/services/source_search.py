"""Live web search and source credibility classification for news verification."""

import asyncio
import logging
from dataclasses import dataclass
from typing import List, Optional
from urllib.parse import urlparse

import httpx

from config import get_settings

logger = logging.getLogger("veridica.source_search")

FACT_CHECK_DOMAINS = {
    "snopes.com",
    "politifact.com",
    "factcheck.org",
    "fullfact.org",
    "altnews.in",
    "boomlive.in",
    "checkyourfact.com",
    "leadstories.com",
}

WIRE_AND_MAJOR_NEWS_DOMAINS = {
    "reuters.com",
    "apnews.com",
    "bbc.com",
    "bbc.co.uk",
    "npr.org",
    "pbs.org",
    "nytimes.com",
    "washingtonpost.com",
    "theguardian.com",
    "wsj.com",
    "economist.com",
    "aljazeera.com",
    "bloomberg.com",
    "nature.com",
    "science.org",
    "thelancet.com",
    "who.int",
    "un.org",
    "nasa.gov",
    "cdc.gov",
    "nih.gov",
    "en.wikipedia.org",
}


@dataclass
class SearchHit:
    """A single retrieved web source."""

    title: str
    url: str
    snippet: str
    domain: str
    source_name: str
    credibility_tier: str
    published_date: Optional[str] = None


def classify_domain_credibility(domain: str) -> tuple[str, str]:
    """Return (friendly_source_name, credibility_tier) for a domain."""
    clean = domain.lower().lstrip("www.")
    base_name = clean.split(".")[0].capitalize() if clean else "Web Source"

    if clean.endswith(".gov") or clean.endswith(".gov.uk") or clean.endswith(".gov.in") or ".gov." in clean:
        return clean, "Official Government / Public Agency"
    if clean.endswith(".edu") or clean.endswith(".ac.uk"):
        return clean, "Academic / Research Institution"
    if clean in FACT_CHECK_DOMAINS:
        return base_name, "Established Fact-Checking Organization"
    if clean in WIRE_AND_MAJOR_NEWS_DOMAINS:
        return base_name, "Reputable News / Reference Organization"
    return clean, "General Web / Secondary Source"


def active_search_provider_name() -> str:
    """Return the name of the active search provider."""
    settings = get_settings()
    if settings.tavily_api_key:
        return "Tavily Search API"
    if settings.serper_api_key:
        return "Serper Google Search API"
    return "DuckDuckGo Live Web Search"


async def _search_tavily(query: str, max_results: int) -> List[SearchHit]:
    settings = get_settings()
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            "https://api.tavily.com/search",
            json={
                "api_key": settings.tavily_api_key,
                "query": query,
                "search_depth": "advanced",
                "max_results": max_results,
            },
        )
        resp.raise_for_status()
        data = resp.json()

    hits: List[SearchHit] = []
    for item in data.get("results", []):
        url = item.get("url", "")
        domain = urlparse(url).netloc.lower()
        name, tier = classify_domain_credibility(domain)
        hits.append(
            SearchHit(
                title=item.get("title") or domain,
                url=url,
                snippet=item.get("content") or "",
                domain=domain,
                source_name=name,
                credibility_tier=tier,
                published_date=item.get("published_date"),
            )
        )
    return hits


async def _search_serper(query: str, max_results: int) -> List[SearchHit]:
    settings = get_settings()
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            "https://google.serper.dev/search",
            headers={"X-API-KEY": settings.serper_api_key, "Content-Type": "application/json"},
            json={"q": query, "num": max_results},
        )
        resp.raise_for_status()
        data = resp.json()

    hits: List[SearchHit] = []
    for item in data.get("organic", []):
        url = item.get("link", "")
        domain = urlparse(url).netloc.lower()
        name, tier = classify_domain_credibility(domain)
        hits.append(
            SearchHit(
                title=item.get("title") or domain,
                url=url,
                snippet=item.get("snippet") or "",
                domain=domain,
                source_name=name,
                credibility_tier=tier,
                published_date=item.get("date"),
            )
        )
    return hits


def _sync_ddg_search(query: str, max_results: int) -> List[SearchHit]:
    from duckduckgo_search import DDGS

    hits: List[SearchHit] = []
    with DDGS() as ddgs:
        for item in ddgs.text(query, max_results=max_results):
            url = item.get("href", "")
            if not url:
                continue
            domain = urlparse(url).netloc.lower()
            name, tier = classify_domain_credibility(domain)
            hits.append(
                SearchHit(
                    title=item.get("title") or domain,
                    url=url,
                    snippet=item.get("body") or "",
                    domain=domain,
                    source_name=name,
                    credibility_tier=tier,
                )
            )
    return hits


async def _fallback_http_search(query: str, max_results: int) -> List[SearchHit]:
    """Pure-Python live search fallback using Wikipedia & DuckDuckGo HTML (no lxml dependency)."""
    from bs4 import BeautifulSoup

    hits: List[SearchHit] = []
    headers = {
        "User-Agent": "VERIDICA-FactCheck/1.0 (+https://github.com/veridica)"
    }
    async with httpx.AsyncClient(timeout=12.0, headers=headers, follow_redirects=True) as client:
        # 1. DuckDuckGo HTML endpoint
        try:
            resp = await client.post(
                "https://html.duckduckgo.com/html/",
                data={"q": query},
            )
            if resp.status_code == 200:
                soup = BeautifulSoup(resp.text, "html.parser")
                for res in soup.select(".result")[:max_results]:
                    a_tag = res.select_one(".result__a")
                    snip_tag = res.select_one(".result__snippet")
                    if not a_tag or not a_tag.get("href"):
                        continue
                    url = str(a_tag["href"])
                    if not url.startswith("http"):
                        continue
                    domain = urlparse(url).netloc.lower()
                    name, tier = classify_domain_credibility(domain)
                    hits.append(
                        SearchHit(
                            title=a_tag.get_text(" ", strip=True) or domain,
                            url=url,
                            snippet=snip_tag.get_text(" ", strip=True) if snip_tag else "",
                            domain=domain,
                            source_name=name,
                            credibility_tier=tier,
                        )
                    )
        except Exception as exc:
            logger.debug("DDG HTML fallback failed: %s", exc)

        # 2. Wikipedia OpenSearch / Query API as supplementary reference
        if len(hits) < max_results:
            try:
                wiki_resp = await client.get(
                    "https://en.wikipedia.org/w/api.php",
                    params={
                        "action": "query",
                        "list": "search",
                        "srsearch": query,
                        "srlimit": min(3, max_results),
                        "format": "json",
                    },
                )
                if wiki_resp.status_code == 200:
                    for item in wiki_resp.json().get("query", {}).get("search", []):
                        title = item.get("title", "")
                        if not title:
                            continue
                        wiki_url = f"https://en.wikipedia.org/wiki/{title.replace(' ', '_')}"
                        raw_snip = BeautifulSoup(item.get("snippet", ""), "html.parser").get_text(" ", strip=True)
                        hits.append(
                            SearchHit(
                                title=f"{title} - Wikipedia",
                                url=wiki_url,
                                snippet=raw_snip,
                                domain="en.wikipedia.org",
                                source_name="En",
                                credibility_tier="Reputable News / Reference Organization",
                            )
                        )
            except Exception as exc:
                logger.debug("Wikipedia fallback failed: %s", exc)

    return hits


async def search_credible_sources(queries: List[str], max_per_query: int = 5) -> List[SearchHit]:
    """Run live web searches across one or more queries and deduplicate by URL."""
    settings = get_settings()
    all_hits: List[SearchHit] = []
    seen_urls: set[str] = set()

    for q in queries:
        q_clean = q.strip()
        if not q_clean:
            continue
        batch: List[SearchHit] = []
        try:
            if settings.tavily_api_key:
                batch = await _search_tavily(q_clean, max_per_query)
            elif settings.serper_api_key:
                batch = await _search_serper(q_clean, max_per_query)
            else:
                batch = await asyncio.to_thread(_sync_ddg_search, q_clean, max_per_query)
        except Exception as exc:
            logger.warning("Primary search failed for query '%s': %s; using HTTP fallback.", q_clean, exc)
            batch = await _fallback_http_search(q_clean, max_per_query)

        if not batch and not (settings.tavily_api_key or settings.serper_api_key):
            batch = await _fallback_http_search(q_clean, max_per_query)

        for hit in batch:
            if hit.url and hit.url not in seen_urls:
                seen_urls.add(hit.url)
                all_hits.append(hit)

    return all_hits
