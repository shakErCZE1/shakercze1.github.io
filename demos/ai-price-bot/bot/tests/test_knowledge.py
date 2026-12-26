"""Тесты загрузки, валидации, XLSX, Google Sheets URL и горячей перезагрузки прайсов."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest
from openpyxl import Workbook

from config import PRESETS_DIR
from knowledge.loader import (
    KnowledgeRegistry,
    load_niche_from_csv,
    load_niche_from_xlsx,
    load_niche_from_yaml,
    normalize_google_sheet_csv_url,
)
from knowledge.validator import KnowledgeValidationError


def test_all_four_yaml_and_csv_presets_load():
    registry = KnowledgeRegistry(PRESETS_DIR)
    assert registry.list_ids() == ["kitchen", "remont", "okna", "auto"]
    for nid in registry.list_ids():
        y_cfg = load_niche_from_yaml(PRESETS_DIR / f"{nid}.yaml")
        c_cfg = load_niche_from_csv(PRESETS_DIR / f"{nid}_table.csv")
        assert c_cfg.niche_id == y_cfg.niche_id
        assert c_cfg.company_name == y_cfg.company_name
        assert len(c_cfg.prices) == len(y_cfg.prices)
        assert len(c_cfg.faq) == len(y_cfg.faq)


def test_google_sheet_url_normalization():
    url = "https://docs.google.com/spreadsheets/d/1AbCdEf12345/edit#gid=987654"
    assert (
        normalize_google_sheet_csv_url(url)
        == "https://docs.google.com/spreadsheets/d/1AbCdEf12345/export?format=csv&gid=987654"
    )
    direct = "https://docs.google.com/spreadsheets/d/1AbCdEf12345/export?format=csv&gid=0"
    assert normalize_google_sheet_csv_url(direct) == direct


def test_load_niche_from_xlsx(tmp_path: Path):
    wb = Workbook()
    ws = wb.active
    ws.append(["section", "key", "category", "name", "unit", "price_from", "price_to", "notes"])
    ws.append(["meta", "niche_id", "", "", "", "", "", "demo_xlsx"])
    ws.append(["meta", "company_name", "", "", "", "", "", "Тест XLSX"])
    ws.append(["meta", "city", "", "", "", "", "", "Кемерово"])
    ws.append(["meta", "address", "", "", "", "", "", "ул. Тестовая, 1"])
    ws.append(["meta", "hours", "", "", "", "", "", "09:00–18:00"])
    ws.append(["price", "T-1", "Услуги", "Базовая услуга", "шт", 1000, 1500, "Описание"])
    ws.append(["faq", "F-1", "гарантия", "Есть гарантия?", "", "", "", "Да, 12 месяцев."])
    ws.append(["calc_opt", "s1", "step1", "Стандарт", "base_rate", 1000, "", ""])
    ws.append(["calc_opt", "s2", "step2", "Обычный", "coeff", 1.0, "", ""])
    ws.append(["calc_opt", "s3", "step3", "Без допов", "addon_flat", 0, "", ""])
    xlsx_path = tmp_path / "price.xlsx"
    wb.save(xlsx_path)

    cfg = load_niche_from_xlsx(xlsx_path)
    assert cfg.niche_id == "demo_xlsx"
    assert cfg.prices[0].price_from == 1000.0
    assert cfg.faq[0].answer == "Да, 12 месяцев."


def test_validator_rejects_broken_table(tmp_path: Path):
    bad_yaml = tmp_path / "bad.yaml"
    bad_yaml.write_text(
        """
niche_id: bad
company_name: ""
city: ""
address: ""
hours: ""
prices:
  - { code: X, name: "Минус", unit: шт, price_from: -100, price_to: -50 }
faq: []
calc:
  unit_min: 1
  unit_max: 5
  step1_options: []
  step2_options: []
  step3_options: []
""",
        encoding="utf-8",
    )
    with pytest.raises(KnowledgeValidationError):
        load_niche_from_yaml(bad_yaml)


@pytest.mark.asyncio
async def test_hot_reload_from_mocked_google_sheet(tmp_path: Path):
    csv_text = (PRESETS_DIR / "kitchen_table.csv").read_text(encoding="utf-8")
    csv_text = csv_text.replace("Сибирь Кухни", "Обновлённые Кухни")

    registry = KnowledgeRegistry(
        PRESETS_DIR,
        external_source_url="https://docs.google.com/spreadsheets/d/FAKEID/edit#gid=0",
    )

    class _FakeResp:
        text = csv_text

        def raise_for_status(self):
            return None

    with patch("knowledge.loader.httpx.AsyncClient.get", new=AsyncMock(return_value=_FakeResp())):
        res = await registry.reload()

    assert res["ok"] is True
    assert registry.get("kitchen").company_name == "Обновлённые Кухни"


@pytest.mark.asyncio
async def test_hot_reload_keeps_previous_data_on_error(tmp_path: Path):
    registry = KnowledgeRegistry(
        PRESETS_DIR,
        external_source_url="https://docs.google.com/spreadsheets/d/BROKEN/edit#gid=0",
    )
    with patch("knowledge.loader.httpx.AsyncClient.get", new=AsyncMock(side_effect=RuntimeError("network down"))):
        res = await registry.reload()
    assert res["ok"] is False
    assert registry.get("kitchen").company_name == "Сибирь Кухни"
