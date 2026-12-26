"""Генерация QR-кодов перехвата отзывов для всех 4 ниш в bot/tmp/qr/."""

from __future__ import annotations

import sys
from pathlib import Path

BOT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BOT_ROOT))

from config import load_settings
from knowledge.loader import KnowledgeRegistry
from reviews.qr_generator import generate_review_qr_png


def main() -> None:
    settings = load_settings()
    uname = settings.bot_username or "BOT_USERNAME"
    registry = KnowledgeRegistry(settings.presets_dir, default_niche=settings.default_niche)
    out_dir = BOT_ROOT / "tmp" / "qr"
    for niche in registry.all():
        link = f"https://t.me/{uname}?start=review_{niche.niche_id}"
        dest = out_dir / f"qr_review_{niche.niche_id}.png"
        generate_review_qr_png(link, output_path=dest)
        print(f"QR сохранён: {dest} -> {link}")


if __name__ == "__main__":
    main()
