
import asyncio
import json
import re
from datetime import datetime
from urllib.parse import urlparse, urlunparse

from ai_analyzer import analyze_claim, verify_claim_with_evidence
from search_engine import search_web
from crawler import crawl_page


# ==========================================
# VERIDICA CONFIGURATION
# ==========================================

MAX_SEARCH_RESULTS = 5
MAX_SOURCES_TO_CRAWL = 5

MIN_RELEVANCE_SCORE = 25
MIN_CONTENT_LENGTH = 300
MAX_CONTENT_LENGTH = 5000

OFFICIAL_DOMAINS = (
    ".gov.in",
    ".gov",
    ".edu",
    ".ac.in",
)

ESTABLISHED_DOMAINS = (
    "thehindu.com",
    "indianexpress.com",
    "bbc.com",
    "bbc.co.uk",
    "reuters.com",
    "apnews.com",
    "nature.com",
    "science.org",
    "orfonline.org",
)

SOCIAL_DOMAINS = (
    "facebook.com",
    "linkedin.com",
    "instagram.com",
    "x.com",
    "twitter.com",
    "reddit.com",
)

GENERIC_PAGE_TITLES = (
    "home",
    "homepage",
    "welcome",
    "login",
    "sign in",
    "register",
    "search results",
    "government portal",
    "national portal of india",
)

BOILERPLATE_PHRASES = (
    "cookie policy",
    "accept all cookies",
    "decline optional cookies",
    "skip to main content",
    "accessibility tools",
    "sign in",
    "sign up",
    "all rights reserved",
    "privacy policy",
)


# ==========================================
# 1. TEXT NORMALIZATION
# ==========================================

def normalize_text(text):

    text = (text or "").lower()
    text = re.sub(r"https?://\S+", " ", text)
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text)

    return text.strip()


def normalize_url(url):

    try:

        parsed = urlparse(url.strip())

        hostname = (parsed.hostname or "").lower()

        if hostname.startswith("www."):
            hostname = hostname[4:]

        path = parsed.path.rstrip("/")

        return urlunparse((
            parsed.scheme.lower() or "https",
            hostname,
            path,
            "",
            "",
            ""
        ))

    except Exception:

        return url.strip()


# ==========================================
# 2. SOURCE CLASSIFICATION
# ==========================================

def classify_source(url):

    domain = urlparse(url).hostname or ""
    domain = domain.lower()

    if domain.startswith("www."):
        domain = domain[4:]

    if any(domain.endswith(item) for item in OFFICIAL_DOMAINS):
        return "official_or_academic", 3

    if any(
        domain == item or domain.endswith("." + item)
        for item in ESTABLISHED_DOMAINS
    ):
        return "established_publisher", 2

    if any(
        domain == item or domain.endswith("." + item)
        for item in SOCIAL_DOMAINS
    ):
        return "social_media", 0

    return "general", 1


# ==========================================
# 3. SOURCE CREDIBILITY SCORING
# ==========================================

def calculate_credibility_score(source, content=""):

    source_type = source.get("source_type", "general")

    title = normalize_text(source.get("title", ""))

    normalized_content = normalize_text(content)

    combined_text = f"{title} {normalized_content}"

    factors = []

    # Starting score based on publisher category.
    # This is a heuristic, not an objective trust rating.

    if source_type == "official_or_academic":

        score = 75

        factors.append(
            "Official or academic domain"
        )

    elif source_type == "established_publisher":

        score = 70

        factors.append(
            "Recognized news or research publisher"
        )

    elif source_type == "general":

        score = 45

        factors.append(
            "General publisher; reputation needs further checking"
        )

    else:

        score = 20

        factors.append(
            "Social media or unclassified source"
        )

    # Look for research-related information.

    research_terms = (
        "peer reviewed",
        "scientific journal",
        "research paper",
        "research study",
        "published in",
        "university researchers",
        "scientific publication",
    )

    if any(term in combined_text for term in research_terms):

        score += 8

        factors.append(
            "Research or scientific publication indicators found"
        )

    # Look for original research or official reporting.

    primary_terms = (
        "official announcement",
        "original research",
        "research findings",
        "study conducted",
        "research team",
        "government report",
    )

    if any(term in combined_text for term in primary_terms):

        score += 7

        factors.append(
            "Possible primary research or official reporting"
        )

    # Publication date availability.

    if source.get("published_date"):

        score += 5

        factors.append(
            "Publication date available"
        )

    score = max(0, min(score, 100))

    if score >= 80:

        label = "High"

    elif score >= 60:

        label = "Moderate"

    elif score >= 40:

        label = "Limited"

    else:

        label = "Low"

    return {
        "score": score,
        "label": label,
        "factors": factors,
        "method": "Heuristic estimate; not independently verified"
    }


# ==========================================
# 4. PUBLICATION DATE EXTRACTION
# ==========================================

def parse_date(value):

    if not value:
        return None

    value = str(value).strip()

    # Try ISO date and datetime formats first.

    try:

        parsed = datetime.fromisoformat(
            value.replace("Z", "+00:00")
        )

        return parsed.date().isoformat()

    except (ValueError, TypeError):
        pass

    date_formats = (
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%d/%m/%Y",
        "%m/%d/%Y",
        "%B %d, %Y",
        "%b %d, %Y",
        "%d %B %Y",
        "%d %b %Y",
    )

    for date_format in date_formats:

        try:

            parsed = datetime.strptime(
                value,
                date_format
            )

            return parsed.date().isoformat()

        except ValueError:
            continue

    return None


def extract_date_from_content(content, date_type="published"):

    if not content:
        return None

    if date_type == "published":

        labels = (
            r"published on",
            r"published:",
            r"publication date:",
            r"date published:",
            r"posted on",
        )

    else:

        labels = (
            r"last updated",
            r"updated on",
            r"updated:",
            r"last modified",
        )

    date_pattern = (
        r"(\d{4}-\d{2}-\d{2}"
        r"(?:[T ][0-9:.+\-Z]+)?"
        r"|\d{1,2}\s+[A-Za-z]+\s+\d{4}"
        r"|[A-Za-z]+\s+\d{1,2},?\s+\d{4}"
        r"|\d{1,2}[/-]\d{1,2}[/-]\d{4})"
    )

    for label in labels:

        pattern = (
            label
            + r"\s*:?\s*"
            + date_pattern
        )

        match = re.search(
            pattern,
            content,
            re.IGNORECASE
        )

        if match:

            parsed = parse_date(match.group(1))

            if parsed:
                return parsed

    return None


def extract_publication_dates(source, webpage, content):

    published_date = None
    updated_date = None
    date_source = None

    # Check search result metadata first.

    published_fields = (
        "published_date",
        "published_time",
        "datePublished",
        "publication_date",
    )

    updated_fields = (
        "updated_date",
        "modified_date",
        "dateModified",
        "last_updated",
    )

    for field in published_fields:

        if source.get(field):

            published_date = parse_date(
                source[field]
            )

            if published_date:

                date_source = "Search metadata"
                break

    # Check crawler metadata if available.

    metadata = {}

    if isinstance(webpage, dict):

        metadata = webpage.get("metadata", {}) or {}

    if isinstance(metadata, dict):

        if not published_date:

            for field in published_fields:

                if metadata.get(field):

                    published_date = parse_date(
                        metadata[field]
                    )

                    if published_date:

                        date_source = "Webpage metadata"
                        break

        for field in updated_fields:

            if metadata.get(field):

                updated_date = parse_date(
                    metadata[field]
                )

                if updated_date:
                    break

    # Check clearly labelled dates in webpage text.

    if not published_date:

        published_date = extract_date_from_content(
            content,
            "published"
        )

        if published_date:

            date_source = "Extracted webpage text"

    if not updated_date:

        updated_date = extract_date_from_content(
            content,
            "updated"
        )

    return {
        "published_date": published_date,
        "updated_date": updated_date,
        "date_source": date_source or "Unavailable"
    }


# ==========================================
# 5. CHECK GENERIC PAGES
# ==========================================

def is_generic_page(result):

    title = normalize_text(result.get("title", ""))

    url = result.get("url", "")

    path = urlparse(url).path.strip("/")

    if not path:
        return True

    for generic_title in GENERIC_PAGE_TITLES:

        if title == normalize_text(generic_title):
            return True

    return False


# ==========================================
# 6. CLAIM RELEVANCE SCORING
# ==========================================

def calculate_relevance_score(result, claim, analysis):

    title = normalize_text(result.get("title", ""))

    snippet = normalize_text(result.get("content", ""))

    core_claim = normalize_text(
        analysis.get("core_claim", claim)
    )

    combined_text = f"{title} {snippet}"

    core_words = set(core_claim.split())

    important_words = {
        word for word in core_words
        if len(word) > 3
    }

    if not important_words:
        return 0

    title_words = set(title.split())

    snippet_words = set(snippet.split())

    title_matches = important_words.intersection(title_words)

    snippet_matches = important_words.intersection(snippet_words)

    title_score = (
        len(title_matches) / len(important_words)
    ) * 50

    snippet_score = (
        len(snippet_matches) / len(important_words)
    ) * 35

    subject_bonus = 0

    subject_groups = [
        ("petrol", "gasoline"),
        ("seawater", "sea water"),
        ("india", "indian"),
    ]

    for group in subject_groups:

        if any(term in combined_text for term in group):

            subject_bonus += 5

    total_score = (
        title_score
        + snippet_score
        + subject_bonus
    )

    return round(min(total_score, 100), 2)


# ==========================================
# 7. REMOVE DUPLICATE SOURCES
# ==========================================

def remove_duplicate_sources(results, claim, analysis):

    unique_results = []

    seen_urls = set()

    seen_titles = set()

    for result in results:

        url = result.get("url", "").strip()

        title = normalize_text(
            result.get("title", "")
        )

        if not url:
            continue

        normalized_url = normalize_url(url)

        if normalized_url in seen_urls:
            continue

        seen_urls.add(normalized_url)

        if title and title in seen_titles:
            continue

        if title:
            seen_titles.add(title)

        source_type, source_score = classify_source(url)

        relevance_score = calculate_relevance_score(
            result,
            claim,
            analysis
        )

        result["source_type"] = source_type

        result["source_score"] = source_score

        result["relevance_score"] = relevance_score

        unique_results.append(result)

    return unique_results


# ==========================================
# 8. FILTER AND RANK SOURCES
# ==========================================

def rank_sources(results):

    primary_results = []

    for result in results:

        if result["source_type"] == "social_media":
            continue

        if is_generic_page(result):

            print(
                "[FILTERED] Generic page:",
                result.get("title", "")
            )

            continue

        relevance = result["relevance_score"]

        if relevance < MIN_RELEVANCE_SCORE:

            print(
                f"[FILTERED] Low relevance ({relevance}):",
                result.get("title", "")
            )

            continue

        result["ranking_score"] = (
            relevance * 2
            + result["source_score"] * 5
        )

        primary_results.append(result)

    primary_results.sort(
        key=lambda item: item["ranking_score"],
        reverse=True
    )

    return primary_results


# ==========================================
# 9. CHECK EXTRACTED CONTENT QUALITY
# ==========================================

def is_usable_content(content):

    if not content:
        return False

    normalized = normalize_text(content)

    if len(normalized) < MIN_CONTENT_LENGTH:
        return False

    words = normalized.split()

    if len(words) < 50:
        return False

    boilerplate_count = sum(
        normalized.count(phrase)
        for phrase in BOILERPLATE_PHRASES
    )

    if boilerplate_count >= 5:
        return False

    meaningful_words = [
        word for word in words
        if len(word) > 3
    ]

    if len(meaningful_words) < 30:
        return False

    return True


# ==========================================
# 10. CREATE NEWS TIMELINE
# ==========================================

def create_news_timeline(sources):

    timeline = []

    for source in sources:

        published_date = source.get("published_date")

        if not published_date:
            continue

        timeline.append({

            "date": published_date,

            "title": source.get("title", ""),

            "publisher": source.get("publisher", ""),

            "url": source.get("url", ""),

            "updated_date": source.get("updated_date"),

            "date_source": source.get("date_source")

        })

    # Oldest reports first.

    timeline.sort(
        key=lambda item: item["date"]
    )

    return timeline


# ==========================================
# 11. COLLECT EVIDENCE
# ==========================================

async def collect_evidence(claim):

    if not claim or not claim.strip():

        raise ValueError(
            "Please provide a valid claim."
        )

    # STEP 1: CLAIM ANALYSIS

    print("\n[1] ANALYZING CLAIM WITH GEMINI...")

    analysis = analyze_claim(claim)

    print("\n[2] CLAIM ANALYSIS COMPLETED")

    print("Core claim:", analysis["core_claim"])

    # STEP 2: WEB SEARCH

    print("\n[3] SEARCHING WEB WITH TAVILY...")

    all_results = []

    for query in analysis["search_queries"]:

        print("\nSearching:", query)

        results = search_web(
            query,
            max_results=MAX_SEARCH_RESULTS
        )

        print("Results found:", len(results))

        all_results.extend(results)

    # STEP 3: DEDUPLICATION

    print("\n[4] REMOVING DUPLICATE SOURCES...")

    unique_results = remove_duplicate_sources(
        all_results,
        claim,
        analysis
    )

    social_count = sum(
        1 for result in unique_results
        if result["source_type"] == "social_media"
    )

    # STEP 4: RELEVANCE FILTERING

    print("\n[5] FILTERING AND RANKING SOURCES...")

    primary_results = rank_sources(unique_results)

    print("\nTotal unique sources:", len(unique_results))

    print("Relevant sources:", len(primary_results))

    print("Social media excluded:", social_count)

    for source in primary_results:

        print(
            f"\n[{source['source_type']}] "
            f"Relevance: {source['relevance_score']}/100 "
            f"| Ranking: {source['ranking_score']}"
        )

        print(source.get("title", "Untitled"))

    # STEP 5: CRAWL RELEVANT SOURCES

    print("\n[6] EXTRACTING WEBPAGE CONTENT WITH CRAWL4AI...")

    extracted_sources = []

    selected_sources = primary_results[:MAX_SOURCES_TO_CRAWL]

    for index, source in enumerate(selected_sources, start=1):

        url = source["url"]

        print(
            f"\nCrawling source {index}: "
            f"{source.get('title', 'Untitled')}"
        )

        webpage = None

        for attempt in range(1, 3):

            print(f"Attempt {attempt}/2")

            try:

                webpage = await crawl_page(url)

            except Exception as error:

                print("Crawling exception:", repr(error))

                webpage = None

            if webpage and webpage.get("success"):
                break

            if attempt < 2:
                await asyncio.sleep(2)

        if not webpage or not webpage.get("success"):

            print("Could not extract this webpage.")

            continue

        content = (
            webpage.get("content") or ""
        ).strip()

        if not is_usable_content(content):

            print(
                "Skipped: webpage content is not sufficiently useful."
            )

            continue

        # Publication and update dates.

        date_information = extract_publication_dates(
            source,
            webpage,
            content
        )

        # Source credibility score.

        credibility = calculate_credibility_score(
            {
                **source,
                **date_information
            },
            content
        )

        extracted_sources.append({

            "title": source.get("title", ""),

            "url": url,

            "publisher": (
                urlparse(url).hostname or ""
            ),

            "source_type": source["source_type"],

            "source_score": source["source_score"],

            "relevance_score": source["relevance_score"],

            "ranking_score": source["ranking_score"],

            "credibility_score": credibility["score"],

            "credibility_label": credibility["label"],

            "credibility_factors": credibility["factors"],

            "credibility_method": credibility["method"],

            "published_date": date_information["published_date"],

            "updated_date": date_information["updated_date"],

            "date_source": date_information["date_source"],

            "search_snippet": source.get("content", ""),

            "extracted_content": content[:MAX_CONTENT_LENGTH]

        })

        print("Extraction successful!")

        print(
            "Credibility:",
            credibility["score"],
            "/100",
            credibility["label"]
        )

        print(
            "Published date:",
            date_information["published_date"] or "Unavailable"
        )

    # STEP 6: EVIDENCE SUMMARY

    print("\n[7] EVIDENCE COLLECTION COMPLETED")

    print(
        "Successfully extracted:",
        len(extracted_sources)
    )

    # STEP 7: VERIFICATION

    if not extracted_sources:

        print("\n[WARNING] No usable webpage evidence found.")

        verification_report = {

            "original_claim": claim,

            "verdict": "UNVERIFIED",

            "confidence": 0,

            "summary": (
                "VERIDICA could not find or extract sufficient "
                "relevant webpage evidence to verify this claim. "
                "This does not mean the claim is false."
            ),

            "supporting_evidence": [],

            "contradicting_evidence": [],

            "limitations": [
                "No sufficiently relevant webpage evidence was available.",
                "Some search results may have been unrelated.",
                "The claim requires further investigation."
            ]

        }

    else:

        print("\n[8] VERIFYING CLAIM WITH GEMINI...")

        verification_report = verify_claim_with_evidence(
            claim,
            extracted_sources
        )

        print("\n[9] VERIFICATION COMPLETED")

    # STEP 8: NEWS TIMELINE

    print("\n[10] CREATING NEWS TIMELINE...")

    news_timeline = create_news_timeline(
        extracted_sources
    )

    print(
        "Reports with publication dates:",
        len(news_timeline)
    )

    for item in news_timeline:

        print(
            item["date"],
            "|",
            item["publisher"],
            "|",
            item["title"]
        )

    # STEP 9: CREDIBILITY SUMMARY

    credibility_summary = []

    for source in extracted_sources:

        credibility_summary.append({

            "title": source["title"],

            "url": source["url"],

            "publisher": source["publisher"],

            "score": source["credibility_score"],

            "label": source["credibility_label"],

            "factors": source["credibility_factors"],

            "method": source["credibility_method"]

        })

    # STEP 10: PRINT RESULTS

    print("\n========== VERIFICATION RESULT ==========")

    print("Verdict:", verification_report["verdict"])

    print(
        "Confidence:",
        verification_report["confidence"],
        "%"
    )

    print("Summary:", verification_report["summary"])

    print("\n========== SOURCE CREDIBILITY ==========")

    for source in credibility_summary:

        print(
            f"{source['title']} | "
            f"{source['score']}/100 | "
            f"{source['label']}"
        )

    print("\n========== NEWS TIMELINE ==========")

    if news_timeline:

        for item in news_timeline:

            print(
                item["date"],
                "-",
                item["title"]
            )

    else:

        print(
            "No reliable publication dates were found "
            "in the extracted sources."
        )

    # STEP 11: RETURN COMPLETE OUTPUT

    return {

        "analysis": analysis,

        "sources": extracted_sources,

        "search_results": unique_results,

        "verification": verification_report,

        "source_credibility": credibility_summary,

        "news_timeline": news_timeline

    }


# ==========================================
# TEST VERIDICA PIPELINE
# ==========================================

if __name__ == "__main__":

    test_claim = (
        "India has developed a new technology "
        "that produces petrol from seawater."
    )

    try:

        output = asyncio.run(
            collect_evidence(test_claim)
        )

        print("\n========== FINAL VERIFICATION REPORT ==========")

        print(
            json.dumps(
                output["verification"],
                indent=4,
                ensure_ascii=False
            )
        )

        print("\n========== SOURCES USED ==========")

        for index, source in enumerate(
            output["sources"],
            start=1
        ):

            print(f"\n{index}. {source['title']}")

            print("URL:", source["url"])

            print("Type:", source["source_type"])

            print("Relevance:", source["relevance_score"])

            print(
                "Credibility:",
                source["credibility_score"],
                source["credibility_label"]
            )

            print(
                "Published:",
                source["published_date"] or "Unavailable"
            )

        print("\n========== NEWS TIMELINE ==========")

        print(
            json.dumps(
                output["news_timeline"],
                indent=4,
                ensure_ascii=False
            )
        )

        print("\n========== PIPELINE TEST SUCCESSFUL ==========")

    except Exception as error:

        print("\n========== PIPELINE ERROR ==========")

        print(repr(error))
