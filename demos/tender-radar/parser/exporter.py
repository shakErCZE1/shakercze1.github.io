"""Модуль экспорта сохранённых закупок в форматы CSV (UTF-8 BOM) и Excel (.xlsx)."""

from __future__ import annotations

import csv
from pathlib import Path
from typing import Any, Sequence

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from filters import TenderItem

EXPORT_HEADERS = [
    "Номер извещения",
    "Наименование закупки",
    "Заказчик",
    "Площадка / ФЗ",
    "Регион",
    "НМЦК (руб.)",
    "Срок подачи",
    "Теги",
    "Совпавшие ключи",
    "Ссылка",
]


def _record_to_row(record: dict[str, Any] | TenderItem) -> list[Any]:
    """Приводит запись (dict из SQLite или TenderItem) к единому списку колонок."""
    if isinstance(record, TenderItem):
        return [
            record.tender_id,
            record.title,
            record.customer,
            record.law_type,
            record.region,
            round(float(record.budget), 2),
            record.deadline,
            ", ".join(record.tags),
            ", ".join(record.matched_keywords),
            record.source_url,
        ]

    tags_val = record.get("tags", "")
    if isinstance(tags_val, list):
        tags_val = ", ".join(tags_val)

    matched_val = record.get("matched_keywords", "")
    if isinstance(matched_val, list):
        matched_val = ", ".join(matched_val)

    return [
        record.get("tender_id", ""),
        record.get("title", ""),
        record.get("customer", ""),
        record.get("law_type", ""),
        record.get("region", ""),
        round(float(record.get("budget", 0.0)), 2),
        record.get("deadline", ""),
        tags_val,
        matched_val,
        record.get("source_url", ""),
    ]


def export_to_csv(records: Sequence[dict[str, Any] | TenderItem], csv_path: str | Path) -> Path:
    """Выгружает закупки в CSV с кодировкой UTF-8-SIG и разделителем «;» для Excel."""
    output_path = Path(csv_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with output_path.open("w", encoding="utf-8-sig", newline="") as fh:
        writer = csv.writer(fh, delimiter=";", quoting=csv.QUOTE_MINIMAL)
        writer.writerow(EXPORT_HEADERS)
        for record in records:
            row = _record_to_row(record)
            # Форматируем бюджет с фиксированной точностью для табличных редакторов
            row[5] = f"{float(row[5]):.2f}"
            writer.writerow(row)

    return output_path


def export_to_xlsx(records: Sequence[dict[str, Any] | TenderItem], xlsx_path: str | Path) -> Path:
    """Выгружает закупки в Excel (.xlsx) со стилизованной шапкой и автошириной колонок."""
    output_path = Path(xlsx_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    wb = Workbook()
    ws = wb.active
    ws.title = "Тендеры"
    ws.freeze_panes = "A2"

    header_fill = PatternFill(fill_type="solid", fgColor="1E3A5F")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    body_font = Font(name="Calibri", size=10, color="182026")
    thin_side = Side(style="thin", color="DCE3EA")
    cell_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

    ws.append(EXPORT_HEADERS)
    for col_idx in range(1, len(EXPORT_HEADERS) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
        cell.border = cell_border
    ws.row_dimensions[1].height = 24

    for row_idx, record in enumerate(records, start=2):
        row = _record_to_row(record)
        ws.append(row)
        for col_idx in range(1, len(row) + 1):
            cell = ws.cell(row=row_idx, column=col_idx)
            cell.font = body_font
            cell.border = cell_border
            if col_idx == 6:
                cell.number_format = "#,##0.00"
                cell.alignment = Alignment(horizontal="right", vertical="center")
            elif col_idx in (1, 4, 7):
                cell.alignment = Alignment(horizontal="left", vertical="center")
            else:
                cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

    # Автоматический расчёт ширины колонок на основе фактического содержимого
    for col_idx in range(1, len(EXPORT_HEADERS) + 1):
        max_len = len(str(EXPORT_HEADERS[col_idx - 1]))
        for row_idx in range(2, ws.max_row + 1):
            val = ws.cell(row=row_idx, column=col_idx).value
            if val is not None:
                text_val = f"{val:,.2f}" if col_idx == 6 and isinstance(val, (int, float)) else str(val)
                max_len = max(max_len, len(text_val))
        col_letter = get_column_letter(col_idx)
        ws.column_dimensions[col_letter].width = min(max(max_len + 4, 14), 60)

    wb.save(output_path)
    return output_path
