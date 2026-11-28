
import os
from dotenv import load_dotenv
from tavily import TavilyClient

load_dotenv()

API_KEY = os.getenv("TAVILY_API_KEY")

if not API_KEY:
    raise ValueError("TAVILY_API_KEY not found in .env file")

client = TavilyClient(api_key=API_KEY)


def search_web(query, max_results=10):
    try:
        response = client.search(
            query=query,
            search_depth="advanced",
            max_results=max_results,
            include_answer=False
        )

        results = []

        for item in response.get("results", []):
            results.append({
                "title": item.get("title", ""),
                "url": item.get("url", ""),
                "content": item.get("content", ""),
                "raw_content": item.get("raw_content", ""),

                # Publication date fields, when provided by Tavily
                "published_date": (
                    item.get("published_date")
                    or item.get("published_time")
                    or item.get("datePublished")
                    or item.get("publication_date")
                    or item.get("date")
                ),

                # Updated date, when available
                "updated_date": (
                    item.get("updated_date")
                    or item.get("dateModified")
                    or item.get("last_updated")
                ),

                "engine": "tavily"
            })

        return results

    except Exception as error:
        print(f"Tavily search error: {error}")
        return []
