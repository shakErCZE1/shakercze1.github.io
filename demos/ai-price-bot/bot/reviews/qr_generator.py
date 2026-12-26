"""Генератор QR-кодов для сбора и перехвата отзывов."""

from __future__ import annotations

from pathlib import Path

import qrcode


def generate_review_qr_png(deep_link: str, output_path: Path | None = None) -> bytes:
    """Создаёт чистый высококонтрастный PNG QR-код по ссылке ?start=review_<niche>."""
    import io

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=3,
    )
    qr.add_data(deep_link)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#141413", back_color="#FFFFFF")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    data = buf.getvalue()
    if output_path is not None:
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(data)
    return data
