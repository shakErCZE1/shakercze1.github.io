"""Генератор брендированной PDF-сметы «Предварительный_расчёт.pdf» в швейцарской сетке."""

from __future__ import annotations

import io
from datetime import datetime
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from calculator.engine import EstimateResult
from knowledge.models import NicheConfig

# Палитра соответствует студийной системе портфолио (без неонов и пёстрых блоков)
COLOR_INK = colors.HexColor("#141413")
COLOR_SECONDARY = colors.HexColor("#52514E")
COLOR_MUTED = colors.HexColor("#7C7B76")
COLOR_BORDER = colors.HexColor("#E4E3DE")
COLOR_SURFACE_ALT = colors.HexColor("#F8F8F6")
COLOR_ACCENT = colors.HexColor("#1B4D3E")
COLOR_ACCENT_SOFT = colors.HexColor("#EAF2EE")
COLOR_ACCENT_BORDER = colors.HexColor("#C6DDD3")

_FONTS_REGISTERED = False


def _ensure_fonts(fonts_dir: Path) -> tuple[str, str, str, str]:
    """Регистрирует встроенные OFL TTF-шрифты с кириллицей и знаком рубля."""
    global _FONTS_REGISTERED
    reg = "PlexSans"
    med = "PlexSans-Medium"
    bold = "PlexSans-Bold"
    mono = "JBMono"
    mono_sb = "JBMono-SemiBold"

    if not _FONTS_REGISTERED:
        mapping = {
            reg: fonts_dir / "IBMPlexSans-Regular.ttf",
            med: fonts_dir / "IBMPlexSans-Medium.ttf",
            bold: fonts_dir / "IBMPlexSans-Bold.ttf",
            mono: fonts_dir / "JetBrainsMono-Regular.ttf",
            mono_sb: fonts_dir / "JetBrainsMono-SemiBold.ttf",
        }
        for name, font_path in mapping.items():
            if not font_path.exists():
                raise FileNotFoundError(f"Не найден шрифт для PDF: {font_path}")
            pdfmetrics.registerFont(TTFont(name, str(font_path)))
        _FONTS_REGISTERED = True

    return reg, med, bold, mono_sb


def _money(val: int) -> str:
    return f"{int(val):,} ₽".replace(",", " ")


def generate_estimate_pdf(
    niche: NicheConfig,
    estimate: EstimateResult,
    fonts_dir: Path,
    estimate_code: str | None = None,
    output_path: Path | None = None,
) -> bytes:
    """Создаёт PDF-документ предварительного расчёта и возвращает его байты."""
    f_reg, f_med, f_bold, f_mono = _ensure_fonts(Path(fonts_dir))

    now = datetime.now()
    code = estimate_code or f"EST-{now.strftime('%y%m%d-%H%M')}"
    date_str = now.strftime("%d.%m.%Y")

    buffer = io.BytesIO()
    page_w, _ = A4
    margin_x = 18 * mm
    content_w = page_w - 2 * margin_x

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=margin_x,
        rightMargin=margin_x,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"Предварительный расчёт — {niche.company_name}",
        author=niche.company_name,
    )

    st_eyebrow = ParagraphStyle(
        "eyebrow", fontName=f_mono, fontSize=8, leading=10, textColor=COLOR_MUTED
    )
    st_brand = ParagraphStyle(
        "brand", fontName=f_bold, fontSize=18, leading=22, textColor=COLOR_INK
    )
    st_sub = ParagraphStyle(
        "sub", fontName=f_reg, fontSize=9.5, leading=13, textColor=COLOR_SECONDARY
    )
    st_code = ParagraphStyle(
        "code", fontName=f_mono, fontSize=9.5, leading=13, textColor=COLOR_INK, alignment=2
    )
    st_code_muted = ParagraphStyle(
        "code_muted", fontName=f_mono, fontSize=8, leading=11, textColor=COLOR_MUTED, alignment=2
    )
    st_section = ParagraphStyle(
        "section", fontName=f_bold, fontSize=10, leading=13, textColor=COLOR_INK, spaceBefore=6, spaceAfter=4
    )
    st_label = ParagraphStyle(
        "label", fontName=f_reg, fontSize=8.5, leading=11.5, textColor=COLOR_MUTED
    )
    st_val = ParagraphStyle(
        "val", fontName=f_med, fontSize=9.5, leading=13, textColor=COLOR_INK
    )
    st_cell = ParagraphStyle(
        "cell", fontName=f_reg, fontSize=9.2, leading=13, textColor=COLOR_INK
    )
    st_cell_muted = ParagraphStyle(
        "cell_muted", fontName=f_reg, fontSize=8.4, leading=11.5, textColor=COLOR_SECONDARY
    )
    st_num = ParagraphStyle(
        "num", fontName=f_mono, fontSize=9.2, leading=13, textColor=COLOR_INK, alignment=2
    )
    st_label_r = ParagraphStyle("label_r", parent=st_label, alignment=2)
    st_sub_num = ParagraphStyle(
        "sub_num", fontName=f_mono, fontSize=11, leading=14, textColor=COLOR_INK, alignment=2
    )
    st_total_label = ParagraphStyle(
        "total_label", fontName=f_mono, fontSize=8, leading=11, textColor=COLOR_ACCENT
    )
    st_total_val = ParagraphStyle(
        "total_val", fontName=f_bold, fontSize=16.5, leading=21, textColor=COLOR_ACCENT
    )
    st_note = ParagraphStyle(
        "note", fontName=f_reg, fontSize=8.4, leading=12, textColor=COLOR_SECONDARY
    )

    story = []

    # Шапка в швейцарской сетке
    header_tbl = Table(
        [
            [
                Paragraph("ПРЕДВАРИТЕЛЬНАЯ СМЕТА", st_eyebrow),
                Paragraph(f"№ {code}", st_code),
            ],
            [
                Paragraph(niche.company_name, st_brand),
                Paragraph(f"Дата: {date_str}", st_code_muted),
            ],
            [
                Paragraph(f"{niche.title} · {niche.city}", st_sub),
                Paragraph(niche.demo_phone, st_code_muted),
            ],
        ],
        colWidths=[content_w * 0.65, content_w * 0.35],
    )
    header_tbl.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 1.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 1.5),
            ]
        )
    )
    story.append(header_tbl)
    story.append(Spacer(1, 5 * mm))
    story.append(HRFlowable(width="100%", thickness=0.75, color=COLOR_INK, spaceAfter=6 * mm))

    # Параметры заказа (2 колонки)
    story.append(Paragraph("Параметры расчёта", st_section))
    params_rows = []
    pairs = estimate.params_display
    for i in range(0, len(pairs), 2):
        left = pairs[i]
        right = pairs[i + 1] if i + 1 < len(pairs) else None
        params_rows.append(
            [
                [Paragraph(left[0], st_label), Paragraph(left[1], st_val)],
                [Paragraph(right[0], st_label), Paragraph(right[1], st_val)] if right else "",
            ]
        )
    params_tbl = Table(params_rows, colWidths=[content_w * 0.5, content_w * 0.5])
    params_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), COLOR_SURFACE_ALT),
                ("BOX", (0, 0), (-1, -1), 0.5, COLOR_BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, COLOR_BORDER),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    story.append(params_tbl)
    story.append(Spacer(1, 7 * mm))

    # Таблица позиций
    story.append(Paragraph("Структура стоимости", st_section))
    item_rows = [
        [
            Paragraph("Позиция", st_label),
            Paragraph("Основание расчёта", st_label),
            Paragraph("Сумма", ParagraphStyle("hdr_r", parent=st_label, alignment=2)),
        ]
    ]
    for line in estimate.lines:
        item_rows.append(
            [
                Paragraph(line.title, st_cell),
                Paragraph(line.detail, st_cell_muted),
                Paragraph(_money(line.amount), st_num),
            ]
        )
    items_tbl = Table(
        item_rows,
        colWidths=[content_w * 0.40, content_w * 0.37, content_w * 0.23],
    )
    style_cmds = [
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LINEBELOW", (0, 0), (-1, 0), 0.75, COLOR_INK),
        ("LINEBELOW", (0, 1), (-1, -1), 0.5, COLOR_BORDER),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, 0), 6),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 6),
        ("TOPPADDING", (0, 1), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 1), (-1, -1), 8),
    ]
    for row_idx in range(2, len(item_rows), 2):
        style_cmds.append(("BACKGROUND", (0, row_idx), (-1, row_idx), COLOR_SURFACE_ALT))
    items_tbl.setStyle(TableStyle(style_cmds))
    story.append(items_tbl)
    story.append(Spacer(1, 7 * mm))

    # Акцентный блок итога (вилка от - до)
    total_tbl = Table(
        [
            [
                [
                    Paragraph("ОРИЕНТИРОВОЧНАЯ ВИЛКА СТОИМОСТИ", st_total_label),
                    Spacer(1, 2),
                    Paragraph(f"от {_money(estimate.price_min)} до {_money(estimate.price_max)}", st_total_val),
                ],
                [
                    Paragraph("Базовый расчёт по таблице", st_label_r),
                    Paragraph(_money(estimate.subtotal), st_sub_num),
                    Spacer(1, 3),
                    Paragraph("Цены зафиксированы по прайсу", st_label_r),
                ],
            ]
        ],
        colWidths=[content_w * 0.65, content_w * 0.35],
    )
    total_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), COLOR_ACCENT_SOFT),
                ("BOX", (0, 0), (-1, -1), 0.5, COLOR_ACCENT_BORDER),
                ("LINEBEFORE", (0, 0), (0, -1), 3, COLOR_ACCENT),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(total_tbl)
    story.append(Spacer(1, 6 * mm))

    # Сроки, гарантия и условия
    cond_tbl = Table(
        [
            [
                [Paragraph("Срок выполнения", st_label), Paragraph(estimate.lead_time, st_val)],
                [Paragraph("Гарантия по договору", st_label), Paragraph(estimate.warranty, st_val)],
            ]
        ],
        colWidths=[content_w * 0.5, content_w * 0.5],
    )
    cond_tbl.setStyle(
        TableStyle(
            [
                ("LINEBELOW", (0, 0), (-1, -1), 0.5, COLOR_BORDER),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(cond_tbl)
    story.append(Spacer(1, 5 * mm))

    story.append(Paragraph("Примечания", st_section))
    notes_text = (
        f"{estimate.delivery_note} "
        "Документ сформирован автоматически по актуальной таблице прайса и носит справочный характер. "
        "Точная сумма фиксируется в договоре после замера или осмотра. "
        f"{niche.forbidden_note}"
    )
    story.append(Paragraph(notes_text, st_note))

    # Подвал документа (две аккуратные строки без наложения при длинном адресе)
    def _draw_footer(canvas, doc_obj):
        canvas.saveState()
        y_line = 15.5 * mm
        canvas.setStrokeColor(COLOR_BORDER)
        canvas.setLineWidth(0.5)
        canvas.line(margin_x, y_line, page_w - margin_x, y_line)

        canvas.setFont(f_reg, 7.5)
        canvas.setFillColor(COLOR_MUTED)
        canvas.drawString(margin_x, y_line - 4.2 * mm, f"{niche.company_name} · {niche.address}")
        canvas.drawString(margin_x, y_line - 7.8 * mm, f"{niche.hours} · {niche.demo_phone}")
        canvas.setFont(f_mono, 7.2)
        canvas.drawRightString(page_w - margin_x, y_line - 4.2 * mm, "Демо-система")
        canvas.drawRightString(page_w - margin_x, y_line - 7.8 * mm, "разработчик @snak_kozinak")
        canvas.restoreState()

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    pdf_bytes = buffer.getvalue()

    if output_path is not None:
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(pdf_bytes)

    return pdf_bytes
