"""Full fine-tuning script for abacusai/Smaug-AI-Image-Detector on a Cloud CUDA GPU.

Exports ONLY the final merged model weights (~910 MB - 1.7 GB, no optimizer states)
so you can download just the final model or push it to Hugging Face Hub.

Usage on Cloud GPU (Colab A100/L4, Kaggle, RunPod):
    pip install -U "sentence-transformers>=6.1.0" datasets torchvision huggingface_hub scikit-learn pillow
    python train_smaug_full.py --hf_dataset Hemg/AI-VS-REAL-IMAGE-DETECTION --max_samples 20000 --epochs 3
"""

import argparse
import csv
import logging
import sys
from pathlib import Path
from typing import List, Tuple

import torch
import torch.nn as nn
from huggingface_hub import snapshot_download
from PIL import Image
from sklearn.metrics import roc_auc_score
from torch.utils.data import DataLoader, Dataset

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger("veridica.full_train")


class ForensicsImageDataset(Dataset):
    """Dataset returning (PIL.Image, binary_float_label)."""

    def __init__(self, samples: List[Tuple[Image.Image, float]]) -> None:
        self.samples = samples

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int) -> Tuple[Image.Image, float]:
        img, label = self.samples[idx]
        return img.convert("RGB"), label


def load_hf_samples(dataset_id: str, max_samples: int, val_size: int) -> Tuple[List[Tuple[Image.Image, float]], List[Tuple[Image.Image, float]]]:
    from datasets import load_dataset

    ds = load_dataset(dataset_id)
    cols = ds["train"].column_names
    img_col = "image" if "image" in cols else ("img" if "img" in cols else cols[0])
    lbl_col = "label" if "label" in cols else ("labels" if "labels" in cols else cols[1])
    feat = ds["train"].features.get(lbl_col)

    def to_binary(lbl) -> float:
        if hasattr(feat, "int2str") and isinstance(lbl, int):
            return 0.0 if "real" in feat.int2str(lbl).lower() else 1.0
        if isinstance(lbl, str):
            return 0.0 if "real" in lbl.lower() else 1.0
        return 1.0 if int(lbl) > 0 else 0.0

    if "validation" in ds or "test" in ds:
        val_key = "validation" if "validation" in ds else "test"
        tr_split = ds["train"].shuffle(seed=42).select(range(min(max_samples, len(ds["train"]))))
        va_split = ds[val_key].shuffle(seed=42).select(range(min(val_size, len(ds[val_key]))))
    else:
        total = min(max_samples + val_size, len(ds["train"]))
        split = ds["train"].shuffle(seed=42).select(range(total)).train_test_split(test_size=min(val_size, total // 5), seed=42)
        tr_split, va_split = split["train"], split["test"]

    train_samples = [(item[img_col].convert("RGB"), to_binary(item[lbl_col])) for item in tr_split]
    val_samples = [(item[img_col].convert("RGB"), to_binary(item[lbl_col])) for item in va_split]
    return train_samples, val_samples


def load_csv_samples(csv_path: Path) -> Tuple[List[Tuple[Image.Image, float]], List[Tuple[Image.Image, float]]]:
    rows: List[Tuple[Image.Image, float]] = []
    with csv_path.open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            with Image.open(row["image_path"].strip()) as im:
                rows.append((im.convert("RGB"), float(row["label"])))
    split_idx = max(1, int(len(rows) * 0.85))
    return rows[:split_idx], rows[split_idx:]


def main() -> None:
    parser = argparse.ArgumentParser(description="Full fine-tuning for SMAUG AI Image Detector")
    parser.add_argument("--hf_dataset", type=str, default="Hemg/AI-VS-REAL-IMAGE-DETECTION")
    parser.add_argument("--csv", type=Path, default=None)
    parser.add_argument("--max_samples", type=int, default=15000)
    parser.add_argument("--val_size", type=int, default=1500)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch_size", type=int, default=8)
    parser.add_argument("--lr", type=float, default=1e-5)
    parser.add_argument("--label_smoothing", type=float, default=0.03)
    parser.add_argument("--output_dir", type=Path, default=Path("./smaug-full-finetuned"))
    args = parser.parse_args()

    if not torch.cuda.is_available():
        raise SystemExit("CUDA GPU is required for full fine-tuning.")

    repo_path = snapshot_download("abacusai/Smaug-AI-Image-Detector")
    if repo_path not in sys.path:
        sys.path.insert(0, repo_path)

    from smaug_image_detect import SmaugImageDetect, views  # type: ignore

    detector = SmaugImageDetect.from_pretrained(repo_path, device="cuda")
    st_model = detector.st

    train_samples, val_samples = (
        load_csv_samples(args.csv)
        if args.csv
        else load_hf_samples(args.hf_dataset, args.max_samples, args.val_size)
    )
    logger.info("Loaded %d train and %d validation images", len(train_samples), len(val_samples))

    def collate_fn(batch):
        imgs, labels = zip(*batch)
        flat = [{"image": v} for img in imgs for v in views(img, crops=3)]
        return flat, torch.tensor(labels, dtype=torch.float32, device="cuda")

    train_loader = DataLoader(ForensicsImageDataset(train_samples), batch_size=args.batch_size, shuffle=True, collate_fn=collate_fn)
    val_loader = DataLoader(ForensicsImageDataset(val_samples), batch_size=args.batch_size, shuffle=False, collate_fn=collate_fn)

    optimizer = torch.optim.AdamW(st_model.parameters(), lr=args.lr, weight_decay=0.01)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(1, len(train_loader) * args.epochs))
    criterion = nn.BCEWithLogitsLoss()

    best_auc = 0.0
    args.output_dir.mkdir(parents=True, exist_ok=True)

    use_bf16 = torch.cuda.is_bf16_supported()
    amp_dtype = torch.bfloat16 if use_bf16 else torch.float32
    logger.info("Using CUDA AMP dtype: %s", amp_dtype)

    for epoch in range(1, args.epochs + 1):
        st_model.train()
        total_loss = 0.0
        for flat, targets in train_loader:
            optimizer.zero_grad()
            with torch.amp.autocast("cuda", dtype=amp_dtype, enabled=use_bf16):
                features = st_model.tokenize(flat)
                features = {k: v.cuda() if isinstance(v, torch.Tensor) else v for k, v in features.items()}
                logits = st_model(features)["sentence_embedding"].float().view(len(targets), 3).mean(1)
                smooth_targets = targets * (1.0 - args.label_smoothing) + 0.5 * args.label_smoothing
                loss = criterion(logits, smooth_targets)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(st_model.parameters(), 1.0)
            optimizer.step()
            scheduler.step()
            total_loss += float(loss.item())

        st_model.eval()
        val_probs: List[float] = []
        val_labels: List[float] = []
        with torch.no_grad():
            for flat, targets in val_loader:
                logits = st_model.encode(flat, batch_size=16, convert_to_tensor=True).float()
                probs = torch.sigmoid(logits.view(len(targets), 3).mean(1)).cpu().tolist()
                val_probs.extend(probs)
                val_labels.extend(targets.cpu().tolist())

        auc = roc_auc_score(val_labels, val_probs) if len(set(val_labels)) > 1 else 0.0
        logger.info("Epoch %d/%d | Loss: %.4f | Val ROC-AUC: %.4f", epoch, args.epochs, total_loss / max(1, len(train_loader)), auc)

        if auc >= best_auc:
            best_auc = auc
            # Saves ONLY final model weights (no optimizer states) -> ~910 MB - 1.7 GB
            st_model.save(str(args.output_dir))
            src_helper = Path(repo_path) / "smaug_image_detect.py"
            if src_helper.exists():
                (args.output_dir / "smaug_image_detect.py").write_text(src_helper.read_text(encoding="utf-8"), encoding="utf-8")
            logger.info("Exported best model weights to %s (AUC=%.4f)", args.output_dir, best_auc)


if __name__ == "__main__":
    main()
