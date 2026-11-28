"""Explicit helper script to download SMAUG model weights after user permission."""

from pathlib import Path
from huggingface_hub import snapshot_download

from config import get_settings


def main() -> None:
    settings = get_settings()
    cache_dir = Path(settings.model_cache_dir)
    cache_dir.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {settings.smaug_model_id} into {cache_dir}...")
    local_path = snapshot_download(
        repo_id=settings.smaug_model_id,
        cache_dir=str(cache_dir),
        token=settings.hf_token or None,
    )
    print(f"Download complete: {local_path}")


if __name__ == "__main__":
    main()
