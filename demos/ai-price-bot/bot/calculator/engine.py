"""Детерминированный калькулятор вилки стоимости на Python (ИИ никогда не считает сам)."""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, field
from typing import Any

from knowledge.models import CalcOption, NicheConfig


@dataclass
class EstimateLine:
    """Одна строка расшифровки расчёта."""

    title: str
    detail: str
    amount: int


@dataclass
class EstimateResult:
    """Итоговый результат предварительного расчёта."""

    niche_id: str
    company_name: str
    unit_value: float
    unit_short: str
    params_display: list[tuple[str, str]]
    lines: list[EstimateLine]
    subtotal: int
    price_min: int
    price_max: int
    lead_time: str
    warranty: str
    delivery_note: str
    raw_params: dict[str, Any] = field(default_factory=dict)

    def format_money(self, value: int) -> str:
        """Форматирует целую сумму с пробелами и знаком рубля."""
        return f"{int(value):,} ₽".replace(",", " ")

    def format_summary_text(self) -> str:
        """Формирует понятную карточку расчёта для мессенджера."""
        parts = [
            f"Предварительный расчёт · {self.company_name}",
            "",
        ]
        for label, val in self.params_display:
            parts.append(f"• {label}: {val}")
        parts.append("")
        for line in self.lines:
            parts.append(f"  {line.title}: {self.format_money(line.amount)}")
        parts.append("")
        parts.append(
            f"Ориентир: от {self.format_money(self.price_min)} до {self.format_money(self.price_max)}"
        )
        parts.append(f"Сроки: {self.lead_time}")
        parts.append(f"Гарантия: {self.warranty}")
        if self.delivery_note:
            parts.append("")
            parts.append(self.delivery_note)
        return "\n".join(parts)


def _round_to_step(value: float, step: int, mode: str = "nearest") -> int:
    """Округляет сумму к заданному шагу (вниз/вверх/к ближайшему)."""
    if step <= 1:
        return int(round(value))
    if mode == "down":
        return int(math.floor(value / step) * step)
    if mode == "up":
        return int(math.ceil(value / step) * step)
    return int(round(value / step) * step)


def _pick_option(options: list[CalcOption], key: str | None) -> CalcOption:
    """Находит опцию по ключу или возвращает первую по умолчанию."""
    if key:
        for opt in options:
            if opt.key == key:
                return opt
    return options[0]


def _format_unit(value: float) -> str:
    """Красиво форматирует число единиц (3.0 -> '3', 3.2 -> '3,2')."""
    if abs(value - round(value)) < 1e-6:
        return str(int(round(value)))
    return f"{value:.1f}".replace(".", ",")


class CalculatorEngine:
    """Движок расчёта сметы строго по коэффициентам из таблицы ниши."""

    def calculate(self, niche: NicheConfig, params: dict[str, Any]) -> EstimateResult:
        """Вычисляет детерминированную вилку цены с защитой границ."""
        cfg = niche.calc

        raw_unit = params.get("unit", cfg.unit_default)
        try:
            unit_val = float(str(raw_unit).replace(",", "."))
        except (TypeError, ValueError):
            unit_val = cfg.unit_default

        if math.isnan(unit_val) or math.isinf(unit_val):
            unit_val = cfg.unit_default
        unit_val = max(cfg.unit_min, min(cfg.unit_max, unit_val))

        opt1 = _pick_option(cfg.step1_options, str(params.get(cfg.step1_key) or params.get("step1") or ""))
        opt2 = _pick_option(cfg.step2_options, str(params.get(cfg.step2_key) or params.get("step2") or ""))
        opt3 = _pick_option(cfg.step3_options, str(params.get(cfg.step3_key) or params.get("step3") or ""))

        base_rate = 0.0
        coeff = 1.0
        addon_flat = 0.0
        addon_per_unit = 0.0

        for opt in (opt1, opt2, opt3):
            if opt.mode == "base_rate":
                base_rate += opt.value
            elif opt.mode == "coeff":
                coeff *= opt.value if opt.value > 0 else 1.0
            elif opt.mode == "addon_flat":
                addon_flat += opt.value
            elif opt.mode == "addon_per_unit":
                addon_per_unit += opt.value

        if base_rate <= 0:
            base_rate = niche.prices[0].price_from if niche.prices else 10000.0

        base_sum = unit_val * base_rate
        adjusted_sum = base_sum * coeff
        coeff_delta = adjusted_sum - base_sum
        addons_unit_sum = addon_per_unit * unit_val
        subtotal_raw = adjusted_sum + addons_unit_sum + addon_flat
        subtotal = max(0, _round_to_step(subtotal_raw, cfg.round_step, "nearest"))

        price_min = _round_to_step(subtotal_raw * (1.0 - cfg.spread_low), cfg.round_step, "down")
        price_max = _round_to_step(subtotal_raw * (1.0 + cfg.spread_high), cfg.round_step, "up")
        if price_min <= 0:
            price_min = cfg.round_step
        if price_max < price_min:
            price_max = price_min + cfg.round_step

        lines: list[EstimateLine] = [
            EstimateLine(
                title="Базовая стоимость",
                detail=(
                    f"{_format_unit(unit_val)} {cfg.unit_short} × "
                    + f"{int(round(base_rate)):,} ₽".replace(",", " ")
                ),
                amount=int(round(base_sum)),
            )
        ]
        if abs(coeff - 1.0) > 1e-4:
            lines.append(
                EstimateLine(
                    title="Коэффициент сложности / комплектации",
                    detail=f"× {coeff:.2f}".replace(".", ","),
                    amount=int(round(coeff_delta)),
                )
            )
        if addons_unit_sum > 0:
            lines.append(
                EstimateLine(
                    title="Опции на объём",
                    detail=(
                        f"{_format_unit(unit_val)} {cfg.unit_short} × "
                        + f"{int(round(addon_per_unit)):,} ₽".replace(",", " ")
                    ),
                    amount=int(round(addons_unit_sum)),
                )
            )
        if addon_flat > 0:
            lines.append(
                EstimateLine(
                    title="Дополнительные работы и сервис",
                    detail=opt3.label,
                    amount=int(round(addon_flat)),
                )
            )

        params_display = [
            (cfg.unit_label, f"{_format_unit(unit_val)} {cfg.unit_short}"),
            (re.sub(r"^(?:Выберите|Укажите)\s+", "", cfg.step1_title).capitalize(), opt1.label),
            (re.sub(r"^(?:Выберите|Укажите)\s+", "", cfg.step2_title).capitalize(), opt2.label),
            (re.sub(r"^(?:Выберите|Укажите)\s+", "", cfg.step3_title).capitalize(), opt3.label),
        ]

        return EstimateResult(
            niche_id=niche.niche_id,
            company_name=niche.company_name,
            unit_value=unit_val,
            unit_short=cfg.unit_short,
            params_display=params_display,
            lines=lines,
            subtotal=subtotal,
            price_min=price_min,
            price_max=price_max,
            lead_time=niche.lead_time,
            warranty=niche.warranty,
            delivery_note=cfg.delivery_note,
            raw_params={
                "unit": unit_val,
                cfg.step1_key: opt1.key,
                cfg.step2_key: opt2.key,
                cfg.step3_key: opt3.key,
            },
        )

    def try_parse_free_text(self, niche: NicheConfig, text: str) -> dict[str, Any] | None:
        """Пытается извлечь параметры расчёта из свободного вопроса клиента."""
        low = (text or "").lower().replace("ё", "е")
        price_intent = any(
            kw in low
            for kw in (
                "сколько стоит",
                "сколько стоят",
                "посчитай",
                "расчет",
                "рассчита",
                "цена",
                "стоимость",
                "оцени",
                "выйдет",
                "обойдется",
                "почем",
            )
        )
        if not price_intent:
            return None

        params: dict[str, Any] = {}
        matched_specific = False

        if niche.niche_id == "kitchen":
            if "п-образ" in low or "п образ" in low:
                params["layout"] = "u_shape"
                matched_specific = True
            elif "углов" in low:
                params["layout"] = "corner"
                matched_specific = True
            elif "прям" in low:
                params["layout"] = "straight"
                matched_specific = True

            if "эмал" in low or "акрил" in low:
                params["facade"] = "mdf_enamel"
                matched_specific = True
            elif "пленк" in low or "мдф" in low:
                params["facade"] = "mdf_film"
                matched_specific = True
            elif "лдсп" in low or "egger" in low or "еггер" in low:
                params["facade"] = "ldsp"
                matched_specific = True

            if "камен" in low or "камн" in low:
                params["package"] = "stone"
                matched_specific = True
            elif "blum" in low or "блюм" in low or "доводчик" in low:
                params["package"] = "comfort"
                matched_specific = True

            m = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:пог\.?\s*м|м\b|метр)", low)
            if m:
                params["unit"] = float(m.group(1).replace(",", "."))
                matched_specific = True

        elif niche.niche_id == "remont":
            if "капитал" in low or "под ключ" in low:
                params["work_type"] = "capital"
                matched_specific = True
            elif "космет" in low:
                params["work_type"] = "cosmetic"
                matched_specific = True
            elif "потолок" in low or "потол" in low:
                params["work_type"] = "ceiling"
                matched_specific = True

            if "тенев" in low or "дизайн" in low:
                params["tier"] = "shadow"
                matched_specific = True
            elif "комфорт" in low or "карниз" in low:
                params["tier"] = "comfort"
                matched_specific = True

            if "электр" in low or "щиток" in low:
                params["extras"] = "electric"
                matched_specific = True
            elif "светильник" in low or "ламп" in low or "точек" in low:
                params["extras"] = "lights"
                matched_specific = True

            m = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:кв\.?\s*м|м2|м²|квадрат)", low)
            if m:
                params["unit"] = float(m.group(1).replace(",", "."))
                matched_specific = True

        elif niche.niche_id == "okna":
            if "балкон" in low and ("блок" in low or "двер" in low):
                params["window_type"] = "balcony_block"
                matched_specific = True
            elif "трех" in low or "3-ств" in low or "3 ств" in low:
                params["window_type"] = "triple"
                matched_specific = True
            elif "двух" in low or "2-ств" in low or "2 ств" in low:
                params["window_type"] = "double"
                matched_specific = True

            if "80" in low:
                params["profile"] = "p80"
                matched_specific = True
            elif "70" in low or "5-кам" in low or "5 кам" in low:
                params["profile"] = "p70"
                matched_specific = True
            elif "60" in low:
                params["profile"] = "p60"
                matched_specific = True

            if "гост" in low:
                params["extras"] = "full" if "сетк" in low or "вывоз" in low else "gost"
                matched_specific = True

            m = re.search(r"(\d+)\s*(?:окн|шт|конструкц|створ)", low)
            if m:
                params["unit"] = float(m.group(1))
                matched_specific = True

        elif niche.niche_id == "auto":
            if "брон" in low or "пленк" in low or "ppf" in low:
                params["service"] = "ppf"
                matched_specific = True
            elif "керамик" in low or "полиров" in low:
                params["service"] = "ceramic"
                matched_specific = True
            elif "химчист" in low or "салон" in low:
                params["service"] = "clean"
                matched_specific = True
            elif re.search(r"\bто\b", low) or "масл" in low:
                params["service"] = "to"
                matched_specific = True

            if "внедорож" in low or "джип" in low or "минивэн" in low:
                params["car_class"] = "suv"
                matched_specific = True
            elif "кроссовер" in low or "универсал" in low:
                params["car_class"] = "crossover"
                matched_specific = True
            elif "седан" in low or "хэтч" in low:
                params["car_class"] = "sedan"
                matched_specific = True

            if "антидожд" in low:
                params["extras"] = "antirain"
                matched_specific = True
            elif "диагност" in low or "ходов" in low:
                params["extras"] = "diag"
                matched_specific = True

        return params if matched_specific else None
