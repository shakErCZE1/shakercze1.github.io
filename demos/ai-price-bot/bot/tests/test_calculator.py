"""Тесты детерминированного калькулятора по 4 нишам, границам и разбору текста."""

from __future__ import annotations

import pytest

from calculator.engine import CalculatorEngine
from config import PRESETS_DIR
from knowledge.loader import KnowledgeRegistry


@pytest.fixture
def registry() -> KnowledgeRegistry:
    return KnowledgeRegistry(PRESETS_DIR)


def test_kitchen_calculation_with_options(registry: KnowledgeRegistry):
    calc = CalculatorEngine()
    niche = registry.get("kitchen")
    res = calc.calculate(niche, {"unit": 3.0, "layout": "corner", "facade": "mdf_enamel", "package": "stone"})
    # base = 3 * 58000 = 174000; * 1.12 = 194880; + 16500 * 3 = 244380
    assert res.subtotal == 244500
    assert res.price_min < res.subtotal < res.price_max
    assert res.price_min % 500 == 0
    assert res.price_max % 500 == 0


def test_remont_okna_auto_calculations(registry: KnowledgeRegistry):
    calc = CalculatorEngine()

    remont = calc.calculate(
        registry.get("remont"), {"unit": 20, "work_type": "ceiling", "tier": "shadow", "extras": "lights"}
    )
    # base = 15800 * 1.32 = 20856 + 4500 = 25356
    assert 22000 <= remont.price_min <= 24000
    assert 27000 <= remont.price_max <= 29000

    okna = calc.calculate(
        registry.get("okna"), {"unit": 3, "window_type": "double", "profile": "p70", "extras": "gost"}
    )
    # base = 52500 * 1.16 = 60900 + 7200 = 68100
    assert 63000 <= okna.price_min <= 65000
    assert 73500 <= okna.price_max <= 75500

    auto = calc.calculate(
        registry.get("auto"), {"unit": 1, "service": "clean", "car_class": "crossover", "extras": "antirain"}
    )
    # base = 10500 * 1.18 = 12390 + 3200 = 15590
    assert 14000 <= auto.price_min <= 14800
    assert 16800 <= auto.price_max <= 17600


def test_calculator_clamps_invalid_and_extreme_values(registry: KnowledgeRegistry):
    calc = CalculatorEngine()
    niche = registry.get("kitchen")

    neg = calc.calculate(niche, {"unit": -100})
    assert neg.unit_value == niche.calc.unit_min

    huge = calc.calculate(niche, {"unit": 9999})
    assert huge.unit_value == niche.calc.unit_max

    nan_val = calc.calculate(niche, {"unit": "abc"})
    assert nan_val.unit_value == niche.calc.unit_default


@pytest.mark.parametrize(
    "niche_id,query,expected_key,expected_val",
    [
        ("kitchen", "Сколько стоит угловая кухня 3.2 метра в эмали?", "layout", "corner"),
        ("kitchen", "Сколько выйдет прямая кухня 2,5 метра с камнем?", "package", "stone"),
        ("remont", "Сколько стоит натяжной потолок 22 кв м?", "work_type", "ceiling"),
        ("okna", "Сколько стоят 3 окна 70 мм по ГОСТ?", "profile", "p70"),
        ("auto", "Сколько стоит химчистка кроссовера с антидождем?", "car_class", "crossover"),
    ],
)
def test_try_parse_free_text(
    registry: KnowledgeRegistry, niche_id: str, query: str, expected_key: str, expected_val: str
):
    calc = CalculatorEngine()
    niche = registry.get(niche_id)
    parsed = calc.try_parse_free_text(niche, query)
    assert parsed is not None
    assert parsed.get(expected_key) == expected_val
