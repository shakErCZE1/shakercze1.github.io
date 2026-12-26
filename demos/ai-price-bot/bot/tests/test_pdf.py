"""Тесты генерации PDF-смет со встроенным кириллическим шрифтом и рендер PNG."""

from __future__ import annotations

from pathlib import Path

import pypdfium2 as pdfium

from calculator.engine import CalculatorEngine
from config import FONTS_DIR, PRESETS_DIR
from knowledge.loader import KnowledgeRegistry
from pdf_gen.estimate_pdf import generate_estimate_pdf

SCRATCH_PREVIEW = Path(
    r"C:\Users\lizar\.gemini\antigravity\brain\a6a5d85f-f62c-4005-a3e2-ffb76d6f4a64\scratch\pdf_preview.png"
)


def test_generate_pdf_for_all_four_niches_and_render_preview():
    registry = KnowledgeRegistry(PRESETS_DIR)
    calc = CalculatorEngine()

    for nid in registry.list_ids():
        niche = registry.get(nid)
        est = calc.calculate(niche, {})
        pdf_bytes = generate_estimate_pdf(niche, est, fonts_dir=FONTS_DIR, estimate_code=f"EST-{nid.upper()}-01")
        assert pdf_bytes.startswith(b"%PDF")
        assert len(pdf_bytes) > 15_000

        if nid == "kitchen":
            est_full = calc.calculate(
                niche, {"unit": 3.4, "layout": "corner", "facade": "mdf_enamel", "package": "stone"}
            )
            kitchen_pdf = generate_estimate_pdf(
                niche, est_full, fonts_dir=FONTS_DIR, estimate_code="EST-261226-01"
            )
            doc = pdfium.PdfDocument(kitchen_pdf)
            assert len(doc) == 1
            page = doc[0]
            bitmap = page.render(scale=2.0)
            pil_img = bitmap.to_pil()
            SCRATCH_PREVIEW.parent.mkdir(parents=True, exist_ok=True)
            pil_img.save(SCRATCH_PREVIEW, format="PNG")
            doc.close()

    assert SCRATCH_PREVIEW.exists()
    assert SCRATCH_PREVIEW.stat().st_size > 20_000
