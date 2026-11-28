"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent


class Settings(BaseSettings):
    """Centralized settings for the VERIDICA backend."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BASE_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Database (SQLite by default; compatible with PostgreSQL async URLs)
    database_url: str = f"sqlite+aiosqlite:///{(BASE_DIR / 'veridica.db').as_posix()}"

    # Upload & rate limiting
    max_image_size_mb: int = 15
    rate_limit_per_minute: int = 30
    store_uploaded_images: bool = False

    # SMAUG AI Image Detector
    smaug_model_id: str = "abacusai/Smaug-AI-Image-Detector"
    model_cache_dir: str = str(BASE_DIR / "models" / "cache")
    smaug_device: str = "auto"
    auto_download_smaug: bool = False
    hf_token: str = ""

    # News Verification (LLM + Search)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.1-flash-lite"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    tavily_api_key: str = ""
    serper_api_key: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        """Parse comma-separated CORS origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_image_size_bytes(self) -> int:
        """Maximum allowed image upload size in bytes."""
        return self.max_image_size_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
