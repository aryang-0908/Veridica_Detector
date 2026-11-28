"""Refined SMAUG AI Image Detector with multi-scale local patch scanning and ELA forensics."""

import hashlib
import io
import logging
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

import numpy as np
from PIL import Image, ImageChops, ImageOps, UnidentifiedImageError

from config import get_settings

logger = logging.getLogger("veridica.image_detector")


class ModelNotDownloadedError(RuntimeError):
    """Raised when SMAUG model weights are not yet cached locally."""


class InvalidImageError(ValueError):
    """Raised when an uploaded file is not a valid supported image."""


@dataclass
class ImageDetectionOutput:
    """Structured output from the multi-scale SMAUG + forensic image detector."""

    classification: str
    confidence_score: float
    ai_generated_probability: float
    real_image_probability: float
    authenticity_assessment: str
    detection_explanation: str
    limitations_notice: str
    model_name: str
    model_version: str
    width: int
    height: int
    image_format: str
    color_mode: str
    sha256_prefix: str
    inference_device: str
    inference_time_ms: float
    global_ai_probability: float
    peak_patch_ai_probability: float
    ela_anomaly_score: float
    localized_manipulation_flagged: bool
    patches_analyzed: int


class SmaugImageDetectorService:
    """Lazy-loading singleton wrapper around abacusai/Smaug-AI-Image-Detector with local patch forensics."""

    MODEL_ID = "abacusai/Smaug-AI-Image-Detector"
    MODEL_VERSION = "EmbeddingGemma-2 Vision (439M) + Multi-Scale Patch & ELA Forensics"
    ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}

    def __init__(self) -> None:
        self._detector = None
        self._device = "cpu"
        self._local_repo_path: Optional[Path] = None
        self._frozen_head = None

    def check_local_weights(self) -> tuple[bool, str]:
        """Check whether SMAUG weights exist in local cache or local model directory without downloading."""
        settings = get_settings()
        local_override = Path(settings.smaug_model_id)
        if local_override.exists() and local_override.is_dir():
            self._local_repo_path = local_override.resolve()
            return True, f"SMAUG local model ready at {self._local_repo_path.name}"

        cache_dir = Path(settings.model_cache_dir)
        try:
            from huggingface_hub import snapshot_download

            repo_path = snapshot_download(
                repo_id=settings.smaug_model_id,
                cache_dir=str(cache_dir),
                local_files_only=True,
            )
            self._local_repo_path = Path(repo_path)
            return True, f"SMAUG weights ready at {self._local_repo_path.name}"
        except Exception:
            return (
                False,
                "SMAUG model weights (abacusai/Smaug-AI-Image-Detector, ~880 MB) "
                "are not downloaded yet. Explicit user permission is required before downloading.",
            )

    def _ensure_loaded(self) -> None:
        """Load the SMAUG detector from local cache; never auto-download without permission."""
        if self._detector is not None:
            return

        ready, msg = self.check_local_weights()
        if not ready or self._local_repo_path is None:
            raise ModelNotDownloadedError(msg)

        import torch

        settings = get_settings()
        if settings.smaug_device == "auto":
            if torch.cuda.is_available():
                self._device = "cuda"
            elif getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
                self._device = "mps"
            else:
                self._device = "cpu"
        else:
            self._device = settings.smaug_device

        repo_str = str(self._local_repo_path)
        if repo_str not in sys.path:
            sys.path.insert(0, repo_str)

        from smaug_image_detect import SmaugImageDetect  # type: ignore

        logger.info("Loading SMAUG model from %s on device=%s", repo_str, self._device)
        self._detector = SmaugImageDetect.from_pretrained(repo_str, device=self._device)

        head_path = Path(__file__).resolve().parent.parent / "models" / "frozen_forensic_head.joblib"
        if head_path.exists():
            try:
                import joblib

                bundle = joblib.load(head_path)
                self._frozen_head = bundle.get("pipeline")
                logger.info("Loaded frozen-feature forensic head from %s", head_path)
            except Exception as exc:
                logger.warning("Could not load frozen forensic head (%s); using default rules.", exc)

    def validate_and_inspect_image(self, file_path: Path, raw_bytes: bytes) -> tuple[int, int, str, str, str]:
        """Validate image integrity and format using Pillow."""
        try:
            with Image.open(file_path) as img:
                img.verify()
            with Image.open(file_path) as img:
                fmt = (img.format or "").upper()
                if fmt not in self.ALLOWED_FORMATS:
                    raise InvalidImageError(
                        f"Unsupported image format '{fmt}'. Allowed formats: JPG, JPEG, PNG, WEBP."
                    )
                width, height = img.size
                color_mode = img.mode
        except UnidentifiedImageError as exc:
            raise InvalidImageError("The uploaded file is not a valid image.") from exc

        sha256_prefix = hashlib.sha256(raw_bytes).hexdigest()[:16]
        return width, height, fmt, color_mode, sha256_prefix

    @staticmethod
    def _extract_local_patches(img: Image.Image) -> List[Image.Image]:
        """Extract overlapping 2x2 spatial quadrant patches (with 15% overlap) to catch localized edits."""
        rgb = ImageOps.exif_transpose(img).convert("RGB")
        w, h = rgb.size
        if w < 128 or h < 128:
            return []

        patch_w = max(128, int(w * 0.58))
        patch_h = max(128, int(h * 0.58))
        x_offsets = [0, max(0, w - patch_w)]
        y_offsets = [0, max(0, h - patch_h)]

        patches: List[Image.Image] = []
        for y in y_offsets:
            for x in x_offsets:
                patches.append(rgb.crop((x, y, x + patch_w, y + patch_h)))
        # Add center zoom-in patch (50% center crop) for subtle facial/object edits
        cx0, cy0 = w // 4, h // 4
        patches.append(rgb.crop((cx0, cy0, cx0 + w // 2, cy0 + h // 2)))
        return patches

    @staticmethod
    def _compute_ela_anomaly(img: Image.Image) -> float:
        """Compute spatial Error Level Analysis (ELA) inconsistency score in [0, 100].

        Measures how much the maximum 4x4 block compression residual deviates from the
        median block residual—helping detect localized splicing, inpainting, or retouching.
        """
        rgb = ImageOps.exif_transpose(img).convert("RGB")
        # Resize very large images for fast, consistent ELA block statistics
        max_dim = 1024
        if max(rgb.size) > max_dim:
            rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=90)
        buf.seek(0)
        with Image.open(buf) as resaved:
            diff = ImageChops.difference(rgb, resaved.convert("RGB"))

        arr = np.asarray(diff, dtype=np.float32)
        gray = arr.mean(axis=2)
        h, w = gray.shape
        if h < 32 or w < 32:
            return 0.0

        # Split into 4x4 spatial grid and compute mean residual per block
        block_means: List[float] = []
        bh, bw = h // 4, w // 4
        for r in range(4):
            for c in range(4):
                block = gray[r * bh : (r + 1) * bh, c * bw : (c + 1) * bw]
                block_means.append(float(block.mean()))

        median_val = float(np.median(block_means))
        max_val = float(np.max(block_means))
        std_val = float(np.std(block_means))

        # Ratio of outlier block residual to background median + spread
        ratio = (max_val - median_val) / (median_val + 1.5)
        raw_anomaly = (ratio * 18.0) + (std_val * 2.5)
        return round(max(0.0, min(100.0, raw_anomaly)), 2)

    @staticmethod
    def _calibrate_prob(raw_prob_0_to_1: float) -> float:
        """Calibrate raw sigmoid output into [1.2, 98.8]% so no result claims 100% certainty."""
        pct = max(0.0, min(1.0, raw_prob_0_to_1)) * 100.0
        if pct >= 96.0:
            # Smoothly compress extreme high confidence into 95.5% - 98.8%
            pct = 95.5 + ((pct - 96.0) / 4.0) * 3.3
        elif pct <= 4.0:
            # Smoothly compress extreme low confidence into 1.2% - 4.5%
            pct = 1.2 + (pct / 4.0) * 3.3
        return round(max(1.2, min(98.8, pct)), 2)

    def analyze(self, file_path: Path, raw_bytes: bytes) -> ImageDetectionOutput:
        """Run multi-scale SMAUG detection + spatial ELA forensics on a validated image."""
        width, height, fmt, color_mode, sha256_prefix = self.validate_and_inspect_image(
            file_path, raw_bytes
        )
        self._ensure_loaded()

        start_t = time.perf_counter()

        with Image.open(file_path) as img:
            ela_anomaly = self._compute_ela_anomaly(img)
            local_patches = self._extract_local_patches(img)

        # 1. Global 3-crop SMAUG score (calibrated to never claim 0% or 100%)
        global_raw = float(self._detector(str(file_path), crops=3))
        global_ai_prob = self._calibrate_prob(global_raw)

        # 2. Local overlapping patch scan (catches minor/localized edits)
        peak_patch_ai_prob = global_ai_prob
        mean_patch_ai_prob = global_ai_prob
        patches_analyzed = 3  # from global crops=3
        if local_patches:
            patch_scores = self._detector(local_patches, crops=1, batch_size=8)
            patch_probs = [self._calibrate_prob(float(s)) for s in patch_scores]
            peak_patch_ai_prob = max(patch_probs)
            mean_patch_ai_prob = round(float(np.mean(patch_probs)), 2)
            patches_analyzed += len(local_patches)

        elapsed_ms = (time.perf_counter() - start_t) * 1000.0

        # Detect localized manipulation signal (e.g. small AI inpaint or splice on a real photo)
        patch_discrepancy = peak_patch_ai_prob - global_ai_prob
        localized_flagged = (
            (peak_patch_ai_prob >= 55.0 and global_ai_prob < 55.0)
            or (patch_discrepancy >= 18.0 and peak_patch_ai_prob >= 48.0)
            or (ela_anomaly >= 62.0 and peak_patch_ai_prob >= 42.0)
        )

        # Effective synthetic signal: use trained frozen-feature head if available, else multi-scale blend
        if self._frozen_head is not None:
            feat_vec = np.asarray(
                [[global_ai_prob, peak_patch_ai_prob, patch_discrepancy, ela_anomaly, mean_patch_ai_prob]],
                dtype=np.float32,
            )
            head_raw = float(self._frozen_head.predict_proba(feat_vec)[0][1])
            effective_ai_prob = self._calibrate_prob(head_raw)
        else:
            effective_ai_prob = (
                round(min(98.8, max(1.2, max(global_ai_prob, 0.4 * global_ai_prob + 0.6 * peak_patch_ai_prob))), 2)
                if localized_flagged
                else global_ai_prob
            )
        effective_real_prob = round(100.0 - effective_ai_prob, 2)

        if global_ai_prob >= 65.0 or peak_patch_ai_prob >= 75.0:
            classification = "LIKELY AI-GENERATED"
            confidence_score = min(98.8, max(global_ai_prob, peak_patch_ai_prob))
            assessment = (
                f"Strong synthetic-generation signal detected (Global SMAUG: {global_ai_prob:.1f}%, "
                f"Peak Local Patch: {peak_patch_ai_prob:.1f}%)."
            )
            explanation = (
                "Multi-scale SMAUG analysis evaluated both global image crops and overlapping "
                "local regions. High scores indicate generative diffusion/synthesis artifacts "
                "either across the entire image or concentrated in a specific manipulated region."
            )
        elif localized_flagged or (35.0 < effective_ai_prob < 65.0):
            classification = "UNCERTAIN / INCONCLUSIVE"
            confidence_score = round(max(effective_ai_prob, effective_real_prob), 2)
            if localized_flagged:
                assessment = (
                    f"Possible minor or localized manipulation detected. While the global score is "
                    f"{global_ai_prob:.1f}%, a localized region scored {peak_patch_ai_prob:.1f}% AI "
                    f"(ELA spatial anomaly: {ela_anomaly:.1f}/100)."
                )
                explanation = (
                    "Global averaging alone can mask small edits such as object removal, "
                    "inpainting, or face retouching. The overlapping patch scan and Error Level "
                    "Analysis (ELA) detected localized inconsistencies worth manual inspection."
                )
            else:
                assessment = (
                    f"Intermediate signal (Global: {global_ai_prob:.1f}%, Peak Patch: "
                    f"{peak_patch_ai_prob:.1f}%, ELA Anomaly: {ela_anomaly:.1f}/100) falls in the inconclusive band."
                )
                explanation = (
                    "Scores between 35% and 65% indicate mixed visual features—common in heavily "
                    "compressed social-media images, filters, or subtle post-processing."
                )
        else:
            classification = "LIKELY AUTHENTIC"
            confidence_score = effective_real_prob
            assessment = (
                f"Consistent authentic signal across global and local scans (Global AI: {global_ai_prob:.1f}%, "
                f"Peak Local Patch: {peak_patch_ai_prob:.1f}%, ELA Anomaly: {ela_anomaly:.1f}/100)."
            )
            explanation = (
                f"Evaluated {patches_analyzed} multi-scale SMAUG crops plus 4x4 spatial Error Level Analysis. "
                "Neither global synthesis traces nor localized patch anomalies exceeded detection thresholds."
            )

        limitations = (
            "A model confidence score is a statistical estimate from the neural network and ELA heuristics, "
            "not a guaranteed proof of authenticity or fabrication. Very small pixel edits (<5% area) or "
            "heavy re-encoding can still evade automated detection."
        )

        return ImageDetectionOutput(
            classification=classification,
            confidence_score=confidence_score,
            ai_generated_probability=effective_ai_prob,
            real_image_probability=effective_real_prob,
            authenticity_assessment=assessment,
            detection_explanation=explanation,
            limitations_notice=limitations,
            model_name=self.MODEL_ID,
            model_version=self.MODEL_VERSION,
            width=width,
            height=height,
            image_format=fmt,
            color_mode=color_mode,
            sha256_prefix=sha256_prefix,
            inference_device=self._device,
            inference_time_ms=elapsed_ms,
            global_ai_probability=global_ai_prob,
            peak_patch_ai_probability=peak_patch_ai_prob,
            ela_anomaly_score=ela_anomaly,
            localized_manipulation_flagged=localized_flagged,
            patches_analyzed=patches_analyzed,
        )


smaug_service = SmaugImageDetectorService()
