
import asyncio
import traceback
import json
import ipaddress

import dns.resolver

from urllib.parse import urlparse, urljoin
from html.parser import HTMLParser

from crawl4ai import (
    AsyncWebCrawler,
    BrowserConfig,
    CrawlerRunConfig
)


# ==========================================
# SSRF PROTECTION
# ==========================================

REDIRECT_CODES = {301, 302, 303, 307, 308}
MAX_REDIRECTS = 5


def validate_url(url):
    """
    Validate a URL before allowing network access.

    Blocks:
    - Non-HTTP protocols
    - Localhost and internal hostnames
    - Private, reserved and non-public IP addresses
    - Domains resolving to non-public IP addresses
    - URLs containing credentials
    """

    try:
        if not isinstance(url, str) or not url.strip():
            return False

        parsed = urlparse(url.strip())

        if parsed.scheme.lower() not in ("http", "https"):
            print("BLOCKED: Unsupported URL scheme")
            return False

        if not parsed.hostname:
            print("BLOCKED: Missing hostname")
            return False

        if parsed.username or parsed.password:
            print("BLOCKED: URL credentials are not allowed")
            return False

        hostname = parsed.hostname.lower().rstrip(".")

        if hostname == "localhost" or hostname.endswith(".localhost"):
            print("BLOCKED: Localhost address")
            return False

        if hostname.endswith((
            ".local",
            ".internal",
            ".test",
            ".invalid"
        )):
            print("BLOCKED: Internal or reserved hostname")
            return False

        # Validate literal IP addresses.
        try:
            address = ipaddress.ip_address(hostname)

            if not address.is_global:
                print("BLOCKED: Non-public IP address")
                return False

            return True

        except ValueError:
            pass

        # Resolve and validate IPv4 and IPv6 addresses.
        resolver = dns.resolver.Resolver()
        resolver.timeout = 3
        resolver.lifetime = 5

        resolved_addresses = []

        for record_type in ("A", "AAAA"):

            try:
                answers = resolver.resolve(
                    hostname,
                    record_type
                )

                for answer in answers:
                    address = ipaddress.ip_address(str(answer))

                    if not address.is_global:
                        print(
                            "BLOCKED: Domain resolves to "
                            "a non-public IP:",
                            address
                        )
                        return False

                    resolved_addresses.append(address)

            except dns.resolver.NoAnswer:
                continue

            except dns.resolver.NXDOMAIN:
                print("BLOCKED: Domain does not exist")
                return False

            except dns.exception.Timeout:
                print("BLOCKED: DNS resolution timed out")
                return False

            except dns.resolver.NoNameservers:
                print("BLOCKED: DNS nameservers unavailable")
                return False

        if not resolved_addresses:
            print("BLOCKED: No usable DNS addresses")
            return False

        return True

    except Exception as error:
        print("URL validation error:", repr(error))
        return False


async def ssrf_request_handler(route):
    """
    Intercept browser requests and manually validate redirects.

    Only GET and HEAD requests are allowed by this conservative
    crawler policy. Every redirect destination is validated
    before another request is made.
    """

    request = route.request
    current_url = request.url
    method = request.method.upper()

    try:

        if method not in ("GET", "HEAD"):
            print("BLOCKED: Unsupported request method:", method)
            await route.abort("blockedbyclient")
            return

        for redirect_count in range(MAX_REDIRECTS + 1):

            # Validate every destination.
            allowed = await asyncio.to_thread(
                validate_url,
                current_url
            )

            if not allowed:
                print("SSRF BLOCKED:", current_url)
                await route.abort("blockedbyclient")
                return

            # Disable automatic redirects.
            response = await route.fetch(
                url=current_url,
                method=method,
                max_redirects=0
            )

            status = response.status
            headers = response.headers

            if status in REDIRECT_CODES:

                location = headers.get("location")

                if not location:
                    await route.fulfill(response=response)
                    return

                if redirect_count >= MAX_REDIRECTS:
                    print("SSRF BLOCKED: Redirect limit exceeded")
                    await route.abort("blockedbyclient")
                    return

                next_url = urljoin(current_url, location)

                print(
                    f"Redirect {redirect_count + 1}: "
                    f"{current_url} -> {next_url}"
                )

                current_url = next_url
                continue

            # Deliver the final response.
            await route.fulfill(response=response)
            return

        print("SSRF BLOCKED: Too many redirects")
        await route.abort("blockedbyclient")

    except Exception as error:

        print("SSRF REQUEST BLOCKED:", repr(error))

        try:
            await route.abort("blockedbyclient")
        except Exception:
            pass


async def install_ssrf_protection(page, context=None, **kwargs):
    """
    Install request interception after page creation
    and before Crawl4AI navigates to the target.
    """

    if context is None:
        context = page.context

    await context.route(
        "**/*",
        ssrf_request_handler
    )

    print("SSRF REQUEST INTERCEPTION INSTALLED")


# ==========================================
# HTML METADATA EXTRACTION
# ==========================================

class PageMetadataParser(HTMLParser):
    """Extract publication dates and article metadata."""

    def __init__(self):
        super().__init__()
        self.metadata = {}
        self.json_ld_blocks = []
        self.current_script = False
        self.script_content = []

    def handle_starttag(self, tag, attrs):

        attrs = dict(attrs)

        if tag.lower() == "meta":

            key = (
                attrs.get("property")
                or attrs.get("name")
                or attrs.get("itemprop")
            )

            value = attrs.get("content")

            if key and value:
                self.metadata[key.lower()] = value.strip()

        if tag.lower() == "time":

            datetime_value = attrs.get("datetime")

            if datetime_value:
                self.metadata.setdefault(
                    "time_datetime",
                    datetime_value.strip()
                )

        if tag.lower() == "script":

            if attrs.get("type", "").lower() == "application/ld+json":
                self.current_script = True
                self.script_content = []

    def handle_data(self, data):

        if self.current_script:
            self.script_content.append(data)

    def handle_endtag(self, tag):

        if tag.lower() == "script" and self.current_script:

            content = "".join(self.script_content).strip()

            if content:
                self.json_ld_blocks.append(content)

            self.current_script = False
            self.script_content = []


def extract_json_dates(data, dates):
    """Find publication and modification dates inside JSON-LD."""

    if isinstance(data, dict):

        for key, value in data.items():

            normalized_key = key.lower()

            if normalized_key in ["datepublished", "datecreated"]:

                if isinstance(value, str):
                    dates.setdefault("published_date", value)

            elif normalized_key == "datemodified":

                if isinstance(value, str):
                    dates.setdefault("updated_date", value)

            if isinstance(value, (dict, list)):
                extract_json_dates(value, dates)

    elif isinstance(data, list):

        for item in data:
            extract_json_dates(item, dates)


def extract_page_metadata(html, crawl_metadata=None):
    """Combine Crawl4AI metadata and HTML metadata."""

    metadata = {}

    if isinstance(crawl_metadata, dict):
        metadata.update(crawl_metadata)

    parser = PageMetadataParser()

    if html:

        try:
            parser.feed(html)
        except Exception:
            pass

    html_metadata = parser.metadata

    published_date = (
        html_metadata.get("article:published_time")
        or html_metadata.get("datepublished")
        or html_metadata.get("date")
        or html_metadata.get("date.created")
        or html_metadata.get("time_datetime")
        or metadata.get("published_date")
        or metadata.get("datePublished")
        or metadata.get("published_time")
    )

    updated_date = (
        html_metadata.get("article:modified_time")
        or html_metadata.get("datemodified")
        or html_metadata.get("last-modified")
        or metadata.get("updated_date")
        or metadata.get("dateModified")
    )

    json_dates = {}

    for block in parser.json_ld_blocks:

        try:
            data = json.loads(block)
            extract_json_dates(data, json_dates)

        except (json.JSONDecodeError, TypeError):
            continue

    published_date = (
        published_date or json_dates.get("published_date")
    )

    updated_date = (
        updated_date or json_dates.get("updated_date")
    )

    metadata.update({
        "published_date": published_date,
        "published_time": published_date,
        "datePublished": published_date,
        "updated_date": updated_date,
        "dateModified": updated_date,
        "html_metadata": html_metadata
    })

    return metadata


# ==========================================
# CRAWL4AI
# ==========================================

async def crawl_page(url):
    """
    Validate URL, install SSRF request interception,
    and extract webpage content and metadata.
    """

    # Validate before browser initialization.
    if not validate_url(url):

        print("\nCRAWLING BLOCKED: Unsafe or invalid URL")
        return None

    try:

        print(f"\nConnecting to: {url}")

        browser_config = BrowserConfig(
            headless=True,
            verbose=True
        )

        run_config = CrawlerRunConfig(
            word_count_threshold=50,
            page_timeout=20000,
            excluded_tags=[
                "script",
                "style",
                "nav",
                "footer"
            ]
        )

        async with AsyncWebCrawler(
            config=browser_config
        ) as crawler:

            # Install hook before navigation.
            crawler.crawler_strategy.set_hook(
                "on_page_context_created",
                install_ssrf_protection
            )

            result = await crawler.arun(
                url=url,
                config=run_config
            )

            if not result.success:

                print("\nCRAWLING FAILED")
                print("URL:", url)
                print("Error:", repr(result.error_message))

                return None

            # Validate the final URL as an additional check.
            final_url = getattr(result, "url", None) or url

            if not validate_url(final_url):

                print("CRAWLING BLOCKED: Unsafe final URL")
                return None

            content = result.markdown or ""

            if not content.strip():

                print("Warning: Webpage returned empty content.")
                return None

            metadata = extract_page_metadata(
                html=result.html or "",
                crawl_metadata=result.metadata
            )

            title = (
                metadata.get("title")
                or result.metadata.get("title", "")
            )

            print("Title:", title)

            print(
                "Published date:",
                metadata.get("published_date") or "Unavailable"
            )

            print(
                "Updated date:",
                metadata.get("updated_date") or "Unavailable"
            )

            return {
                "url": final_url,
                "title": title,
                "content": content,
                "metadata": metadata,
                "success": True
            }

    except Exception as error:

        print("\nCRAWLER EXCEPTION")
        print("URL:", url)
        print("Error:", repr(error))

        traceback.print_exc()

        return None


# ==========================================
# SECURITY AND FUNCTIONALITY TEST
# ==========================================

if __name__ == "__main__":

    test_urls = [
        "https://example.com",
        "http://localhost",
        "http://127.0.0.1",
        "http://192.168.1.1",
        "http://169.254.169.254",
        "file:///etc/passwd"
    ]

    print("\n========== URL SECURITY TEST ==========")

    for test_url in test_urls:

        allowed = validate_url(test_url)

        print(
            test_url,
            "->",
            "ALLOWED" if allowed else "BLOCKED"
        )

    print("\n========== CRAWLER TEST ==========")

    test_url = (
        "https://fuelcellsworks.com/2025/08/27/"
        "electrolyzer/india-tackles-hydrogen-s-water-crisis-"
        "with-low-cost-seawater-electrolyser-from-iit-madras"
    )

    result = asyncio.run(crawl_page(test_url))

    if result:

        print("\nCRAWLING SUCCESSFUL!")
        print("Title:", result["title"])

        print("\nPublication metadata:")

        print(json.dumps(
            result["metadata"],
            indent=4,
            ensure_ascii=False
        ))

        print("\nExtracted content:")
        print(result["content"][:2000])

    else:

        print("\nCRAWLING TEST FAILED OR WAS BLOCKED.")
