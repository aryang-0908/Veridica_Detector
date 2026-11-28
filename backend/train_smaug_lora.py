"""LoRA fine-tuning script for abacusai/Smaug-AI-Image-Detector.

Usage:
    python train_smaug_lora.py --csv dataset.csv --output_dir ./models/smaug-lora-finetuned --epochs 5

Expected CSV columns:
    image_path,label
    path/to/real.jpg,0
    path/to/ai_or_edited.png,1
"""

import argparse
import csv
import logging
import sys
from pathlib import Path
from typing import List, Tuple

import torch
import torch.nn as nn
from PIL import Image
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from torch.utils.data import DataLoader, Dataset

from config import get_settings

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger("veridica.train_lora")


class ImageForensicsDataset(Dataset):
    """Dataset yielding (PIL.Image, float_label) pairs."""

    def __init__(self, samples: List[Tuple[str, float]]) -> None:
        self.samples = samples

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int) -> Tuple[Image.Image, float]:
        path, label = self.samples[idx]
        with Image.open(path) as img:
            return img.convert("RGB"), label


def load_csv_samples(csv_path: Path) -> Tuple[List[Tuple[str, float]], List[str]]:
    """Load (image_path, label) rows and group IDs for leak-free splitting."""
    samples: List[Tuple[str, float]] = []
    groups: List[str] = []
    with csv_path.open("r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            img_path = row["image_path"].strip()
            label = float(row["label"])
            group = row.get("group_id", Path(img_path).stem).strip()
            samples.append((img_path, label))
            groups.append(group)
    if not samples:
        raise ValueError(f"No samples found in {csv_path}")
    return samples, groups


def main() -> None:
    parser = argparse.ArgumentParser(description="LoRA fine-tuning for SMAUG AI Image Detector")
    parser.add_argument("--csv", type=Path, required=True, help="Path to CSV with image_path,label[,group_id]")
    parser.add_argument("--output_dir", type=Path, default=Path("./models/smaug-lora-finetuned"))
    parser.add_argument("--epochs", type=int, default=5)
    parser.add_argument("--batch_size", type=int, default=8)
    parser.add_argument("--lr", type=float, default=2e-4)
    parser.add_argument("--lora_r", type=int, default=16)
    parser.add_argument("--lora_alpha", type=int, default=32)
    parser.add_argument("--label_smoothing", type=float, default=0.03)
    args = parser.parse_args()

    try:
        from peft import LoraConfig, TaskType, get_peft_model
    except ImportError as exc:
        raise SystemExit(
            "The 'peft' library is required for LoRA fine-tuning. Install it with: pip install peft"
        ) from exc

    from huggingface_hub import snapshot_download

    settings = get_settings()
    repo_path = snapshot_download(
        repo_id=settings.smaug_model_id,
        cache_dir=settings.model_cache_dir,
        local_files_only=True,
    )
    if repo_path not in sys.path:
        sys.path.insert(0, repo_path)

    from smaug_image_detect import SmaugImageDetect, views  # type: ignore

    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cpu":
        logger.warning("CUDA GPU not detected. LoRA training on CPU will be very slow.")

    detector = SmaugImageDetect.from_pretrained(repo_path, device=device)
    st_model = detector.st

    # Attach LoRA adapters to the underlying transformer backbone
    lora_config = LoraConfig(
        r=args.lora_r,
        lora_alpha=args.lora_alpha,
        target_modules=["q_proj", "v_proj", "k_proj", "o_proj"],
        lora_dropout=0.05,
        bias="none",
        task_type=TaskType.FEATURE_EXTRACTION,
    )
    st_model[0].auto_model = get_peft_model(st_model[0].auto_model, lora_config)
    st_model[0].auto_model.print_trainable_parameters()

    samples, groups = load_csv_samples(args.csv)
    splitter = GroupShuffleSplit(n_splits=1, test_size=0.15, random_state=42)
    train_idx, val_idx = next(splitter.split(samples, groups=groups))
    train_samples = [samples[i] for i in train_idx]
    val_samples = [samples[i] for i in val_idx]

    def collate_fn(batch):
        images, labels = zip(*batch)
        flat_inputs = [{"image": v} for img in images for v in views(img, crops=3)]
        return flat_inputs, torch.tensor(labels, dtype=torch.float32, device=device)

    train_loader = DataLoader(
        ImageForensicsDataset(train_samples),
        batch_size=args.batch_size,
        shuffle=True,
        collate_fn=collate_fn,
    )
    val_loader = DataLoader(
        ImageForensicsDataset(val_samples),
        batch_size=args.batch_size,
        shuffle=False,
        collate_fn=collate_fn,
    )

    optimizer = torch.optim.AdamW(
        [p for p in st_model.parameters() if p.requires_grad],
        lr=args.lr,
        weight_decay=0.01,
    )
    criterion = nn.BCEWithLogitsLoss()

    best_auc = 0.0
    args.output_dir.mkdir(parents=True, exist_ok=True)

    for epoch in range(1, args.epochs + 1):
        st_model.train()
        total_loss = 0.0
        for flat_inputs, targets in train_loader:
            optimizer.zero_grad()
            features = st_model.tokenize(flat_inputs)
            features = {k: v.to(device) if isinstance(v, torch.Tensor) else v for k, v in features.items()}
            logits = st_model(features)["sentence_embedding"].float().view(len(targets), 3).mean(1)
            smooth_targets = targets * (1.0 - args.label_smoothing) + 0.5 * args.label_smoothing
            loss = criterion(logits, smooth_targets)
            loss.backward()
            optimizer.step()
            total_loss += loss.item()

        # Validation ROC-AUC
        st_model.eval()
        val_probs: List[float] = []
        val_labels: List[float] = []
        with torch.no_grad():
            for flat_inputs, targets in val_loader:
                logits = st_model.encode(flat_inputs, batch_size=16, convert_to_tensor=True).float()
                probs = torch.sigmoid(logits.view(len(targets), 3).mean(1)).cpu().tolist()
                val_probs.extend(probs)
                val_labels.extend(targets.cpu().tolist())

        auc = roc_auc_score(val_labels, val_probs) if len(set(val_labels)) > 1 else 0.0
        logger.info("Epoch %d/%d | Train Loss: %.4f | Val ROC-AUC: %.4f", epoch, args.epochs, total_loss / max(1, len(train_loader)), auc)

        if auc >= best_auc:
            best_auc = auc
            st_model[0].auto_model.save_pretrained(str(args.output_dir / "best_lora_adapter"))
            logger.info("Saved best LoRA adapter (AUC=%.4f)", best_auc)

    # Merge best LoRA adapter into base model for standalone inference
    from peft import PeftModel

    base_detector = SmaugImageDetect.from_pretrained(repo_path, device="cpu")
    base_detector.st[0].auto_model = PeftModel.from_pretrained(
        base_detector.st[0].auto_model, str(args.output_dir / "best_lora_adapter")
    ).merge_and_unload()
    base_detector.st.save(str(args.output_dir))
    src_helper = Path(repo_path) / "smaug_image_detect.py"
    if src_helper.exists():
        (args.output_dir / "smaug_image_detect.py").write_text(src_helper.read_text(encoding="utf-8"), encoding="utf-8")
    logger.info("Merged standalone model saved to %s", args.output_dir)


if __name__ == "__main__":
    main()
