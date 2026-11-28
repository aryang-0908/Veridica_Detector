"""Safe URL validation and public article content extraction with SSRF protection."""

import ipaddress
import logging
import socket
from dataclasses import dataclass
from typing import Optional
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup

logger = logging.getLogger("veridica.url_extractor")

MAX_RESPONSE_BYTES = 2 * 1024 * 1024  # 2 MB cap for fetched web pages
REQUEST_TIMEOUT_SECONDS = 12.0
MAX_REDIRECTS = 4

BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata.google.internal",
    "169.254.169.254",
}


class UnsafeURLError(ValueError):
    """Raised when a URL fails validation or SSRF safety checks."""


class ArticleFetchError(RuntimeError):
    """Raised when a public article cannot be retrieved or parsed."""


@dataclass
class ExtractedArticle:
    """Extracted text and metadata from a public news URL."""

    url: str
    title: str
    description: str
    text: str
    domain: str


def _is_public_ip(ip_str: str) -> bool:
    """Return True only if the IP address is globally routable (not private/loopback/link-local)."""
    ip_obj = ipaddress.ip_address(ip_str)
    if (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    ):
        return False
    # Reject IPv6 mapped IPv4 private addresses
    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped:
        return _is_public_ip(str(ip_obj.ipv4_mapped))
    return True


def validate_public_url(raw_url: str) -> str:
    """Validate URL syntax, scheme, hostname, and resolved IP addresses to prevent SSRF."""
    url = raw_url.strip()
    if not url:
        raise UnsafeURLError("URL cannot be empty.")

    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise UnsafeURLError("Only http:// and https:// URLs are supported.")

    if not parsed.netloc or not parsed.hostname:
        raise UnsafeURLError("Invalid URL: missing hostname.")

    if parsed.username or parsed.password:
        raise UnsafeURLError("URLs containing embedded credentials are not allowed.")

    hostname = parsed.hostname.lower().rstrip(".")
    if hostname in BLOCKED_HOSTNAMES or hostname.endswith(".local") or hostname.endswith(".internal"):
        raise UnsafeURLError("Access to internal or local hostnames is blocked.")

    # Check if hostname is a literal IP address
    try:
        ipaddress.ip_address(hostname)
        if not _is_public_ip(hostname):
            raise UnsafeURLError("Access to private, loopback, or reserved IP addresses is blocked.")
        return url
    except ValueError:
        pass

    # Resolve DNS and verify every returned IP is public
    try:
        addr_info = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror as exc:
        raise ArticleFetchError(f"Could not resolve hostname '{hostname}'.") from exc

    if not addr_info:
        raise ArticleFetchError(f"No DNS records found for '{hostname}'.")

    for entry in addr_info:
        resolved_ip = entry[4][0]
        if not _is_public_ip(resolved_ip):
            raise UnsafeURLError(
                f"Blocked request: hostname '{hostname}' resolves to a non-public IP address."
            )

    return url


async def fetch_article_content(raw_url: str) -> ExtractedArticle:
    """Safely fetch and extract readable article text from a public URL."""
    current_url = validate_public_url(raw_url)

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
        ),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    }

    async with httpx.AsyncClient(
        timeout=REQUEST_TIMEOUT_SECONDS,
        follow_redirects=False,
        headers=headers,
    ) as client:
        response: Optional[httpx.Response] = None
        for _ in range(MAX_REDIRECTS + 1):
            validate_public_url(current_url)
            try:
                response = await client.get(current_url)
            except httpx.TimeoutException as exc:
                raise ArticleFetchError(
                    "Timed out while trying to reach the article URL. Please paste the claim text directly."
                ) from exc
            except httpx.HTTPError as exc:
                raise ArticleFetchError(
                    f"Unable to access the URL ({exc}). Please provide the claim text directly."
                ) from exc

            if response.status_code in (301, 302, 303, 307, 308):
                location = response.headers.get("location")
                if not location:
                    break
                current_url = urljoin(current_url, location)
                continue
            break

        if response is None:
            raise ArticleFetchError("No response received from the target URL.")

        if response.status_code in (301, 302, 303, 307, 308):
            raise ArticleFetchError("Too many redirects while accessing the URL.")

        if response.status_code >= 400:
            raise ArticleFetchError(
                f"The website returned HTTP {response.status_code} and could not be accessed. "
                "Please paste the claim or headline text directly."
            )

        content_type = response.headers.get("content-type", "").lower()
        if "text/html" not in content_type and "application/xhtml" not in content_type:
            raise ArticleFetchError(
                "The URL did not return an HTML article page. Please paste the claim text directly."
            )

        raw_bytes = response.content[:MAX_RESPONSE_BYTES]
        html = raw_bytes.decode(response.encoding or "utf-8", errors="replace")

    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg", "nav", "footer", "aside", "header"]):
        tag.decompose()

    title = ""
    if soup.title and soup.title.string:
        title = soup.title.string.strip()
    og_title = soup.find("meta", attrs={"property": "og:title"})
    if og_title and og_title.get("content"):
        title = og_title["content"].strip()

    description = ""
    meta_desc = soup.find("meta", attrs={"name": "description"}) or soup.find(
        "meta", attrs={"property": "og:description"}
    )
    if meta_desc and meta_desc.get("content"):
        description = meta_desc["content"].strip()

    # Prefer <article> or <main> paragraphs when available
    container = soup.find("article") or soup.find("main") or soup.body or soup
    paragraphs = [
        " ".join(p.get_text(" ", strip=True).split())
        for p in container.find_all(["p", "h1", "h2"])
    ]
    paragraphs = [p for p in paragraphs if len(p) > 30]
    article_text = "\n\n".join(paragraphs)[:6000]

    if not article_text and description:
        article_text = description

    if not article_text and not title:
        raise ArticleFetchError(
            "No readable article text could be extracted from this URL. Please paste the claim text directly."
        )

    domain = urlparse(current_url).netloc.lower()
    return ExtractedArticle(
        url=current_url,
        title=title or domain,
        description=description,
        text=article_text,
        domain=domain,
    )
