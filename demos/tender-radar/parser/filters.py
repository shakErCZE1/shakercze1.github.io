"""Модуль моделей данных, парсинга сумм и многоступенчатой фильтрации закупок."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Iterable, Sequence


@dataclass
class TenderItem:
    """Нормализованная запись тендера, извлечённая из ленты площадки."""

    tender_id: str
    title: str
    customer: str
    law_type: str
    region: str
    budget: float
    deadline: str
    tags: list[str]
    source_url: str
    matched_keywords: list[str] = field(default_factory=list)


def parse_budget(raw_value: str | float | int | None) -> float:
    """Преобразует строковое представление НМЦК в число float.

    Поддерживает обычные и неразрывные пробелы, суффиксы валют («руб.», «₽», «RUB»)
    и десятичную запятую. При некорректном значении выбрасывает ValueError.
    """
    if raw_value is None:
        return 0.0
    if isinstance(raw_value, (int, float)):
        return float(raw_value)

    text = str(raw_value).strip()
    if not text:
        return 0.0

    # Убираем пробелы (включая неразрывные) и буквенные/символьные обозначения валют
    cleaned = text.replace("\xa0", "").replace(" ", "")
    cleaned = re.sub(r"(?i)(руб\.?|rub|₽)", "", cleaned)
    cleaned = cleaned.replace(",", ".")
    cleaned = re.sub(r"[^0-9.\-]", "", cleaned)

    if not cleaned or cleaned in {".", "-", "-."}:
        raise ValueError(f"Не удалось распознать сумму бюджета из строки: {raw_value!r}")

    return float(cleaned)


def normalize_terms(raw: str | Iterable[str] | None) -> list[str]:
    """Разбирает строку ключевых слов или стоп-слов в список терминов нижнего регистра."""
    if raw is None:
        return []

    if isinstance(raw, str):
        parts = re.split(r"[,;\n]+", raw)
    else:
        parts = []
        for item in raw:
            parts.extend(re.split(r"[,;\n]+", str(item)))

    result: list[str] = []
    seen: set[str] = set()
    for part in parts:
        term = part.strip().lower()
        if term and term not in seen:
            seen.add(term)
            result.append(term)
    return result


def evaluate_tender(
    item: TenderItem,
    keywords: Sequence[str] | None = None,
    stopwords: Sequence[str] | None = None,
    min_budget: float = 0.0,
    max_budget: float | None = None,
    law_type: str | None = None,
    region: str | None = None,
) -> tuple[bool, str, list[str]]:
    """Проверяет один тендер по правилам стоп-слов, бюджета, площадки, региона и ключей.

    Возвращает кортеж: (прошёл_ли_фильтр, причина, список_совпавших_ключей).
    """
    searchable_text = " ".join(
        [
            item.tender_id,
            item.title,
            item.customer,
            " ".join(item.tags),
        ]
    ).lower()

    # 1. Приоритетная проверка стоп-слов: наличие стоп-слова отсекает лот даже при совпадении ключей
    norm_stopwords = normalize_terms(stopwords)
    for stopword in norm_stopwords:
        if stopword in searchable_text:
            return False, f"стоп-слово: {stopword}", []

    # 2. Проверка диапазона бюджета НМЦК
    if item.budget < min_budget:
        return False, f"бюджет ниже порога ({item.budget:.2f} < {min_budget:.2f})", []
    if max_budget is not None and item.budget > max_budget:
        return False, f"бюджет выше порога ({item.budget:.2f} > {max_budget:.2f})", []

    # 3. Фильтры по площадке/ФЗ и региону
    if law_type and law_type.strip().lower() not in {"", "все", "all"}:
        if item.law_type.strip().lower() != law_type.strip().lower():
            return False, f"площадка не совпадает ({item.law_type})", []

    if region and region.strip().lower() not in {"", "все", "all"}:
        if item.region.strip().lower() != region.strip().lower():
            return False, f"регион не совпадает ({item.region})", []

    # 4. Проверка ключевых слов
    norm_keywords = normalize_terms(keywords)
    if norm_keywords:
        matched = [kw for kw in norm_keywords if kw in searchable_text]
        if not matched:
            return False, "нет совпадений по ключевым словам", []
        return True, "прошёл фильтрацию", matched

    return True, "прошёл фильтрацию (без ограничения по ключам)", ["базовый профиль"]


def filter_tenders(
    items: Sequence[TenderItem],
    keywords: str | Iterable[str] | None = None,
    stopwords: str | Iterable[str] | None = None,
    min_budget: float = 0.0,
    max_budget: float | None = None,
    law_type: str | None = None,
    region: str | None = None,
) -> tuple[list[TenderItem], dict[str, int]]:
    """Фильтрует список тендеров и собирает подробную статистику отсева."""
    kw_list = normalize_terms(keywords)
    sw_list = normalize_terms(stopwords)

    passed_items: list[TenderItem] = []
    stats = {
        "total_parsed": len(items),
        "passed": 0,
        "dropped_stopwords": 0,
        "dropped_budget": 0,
        "dropped_keywords": 0,
        "dropped_other": 0,
    }

    for item in items:
        ok, reason, matched = evaluate_tender(
            item=item,
            keywords=kw_list,
            stopwords=sw_list,
            min_budget=min_budget,
            max_budget=max_budget,
            law_type=law_type,
            region=region,
        )
        if ok:
            item.matched_keywords = matched
            passed_items.append(item)
            stats["passed"] += 1
        elif reason.startswith("стоп-слово"):
            stats["dropped_stopwords"] += 1
        elif reason.startswith("бюджет"):
            stats["dropped_budget"] += 1
        elif reason.startswith("нет совпадений"):
            stats["dropped_keywords"] += 1
        else:
            stats["dropped_other"] += 1

    return passed_items, stats
