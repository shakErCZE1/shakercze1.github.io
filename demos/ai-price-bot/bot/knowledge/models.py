"""Модели базы знаний (прайс, FAQ, калькулятор, ссылки отзывов) для одной ниши."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class PriceItem:
    """Позиция прайса компании."""

    code: str
    category: str
    name: str
    unit: str
    price_from: float
    price_to: float
    notes: str = ""


@dataclass
class FaqItem:
    """Частый вопрос и эталонный ответ менеджера."""

    question: str
    answer: str
    keywords: list[str] = field(default_factory=list)


@dataclass
class CalcOption:
    """Один вариант выбора в шаге калькулятора."""

    key: str
    label: str
    value: float = 0.0
    mode: str = "coeff"  # "base_rate" | "coeff" | "addon_flat" | "addon_per_unit"


@dataclass
class CalcConfig:
    """Конфигурация формулы расчёта вилки цены для ниши."""

    unit_label: str
    unit_short: str
    unit_min: float
    unit_max: float
    unit_default: float
    unit_presets: list[float]
    step1_title: str
    step1_key: str
    step1_options: list[CalcOption]
    step2_title: str
    step2_key: str
    step2_options: list[CalcOption]
    step3_title: str
    step3_key: str
    step3_options: list[CalcOption]
    spread_low: float = 0.07
    spread_high: float = 0.09
    round_step: int = 500
    delivery_note: str = "Замер и выезд специалиста бесплатные в черте города."


@dataclass
class NicheConfig:
    """Полный профиль вымышленной компании-демо в конкретной нише."""

    niche_id: str
    title: str
    company_name: str
    city: str
    address: str
    hours: str
    demo_phone: str
    warranty: str
    lead_time: str
    greeting: str
    measure_cta: str
    yandex_maps_url: str
    twogis_url: str
    prices: list[PriceItem]
    faq: list[FaqItem]
    calc: CalcConfig
    sample_questions: list[str] = field(default_factory=list)
    forbidden_note: str = "Скидки свыше 10% и индивидуальные акции согласовываются только руководителем."
