"""Валидация загружаемых профилей прайса и FAQ (защита от битых таблиц)."""

from __future__ import annotations

from knowledge.models import NicheConfig


class KnowledgeValidationError(ValueError):
    """Ошибка проверки структуры или значений таблицы знаний."""


def validate_niche(niche: NicheConfig) -> None:
    """Проверяет обязательные поля, неотрицательность цен и корректность формулы."""
    errors: list[str] = []

    if not niche.niche_id or not niche.niche_id.replace("_", "").isalnum():
        errors.append("Некорректный идентификатор ниши (niche_id).")
    if not niche.company_name.strip():
        errors.append(f"[{niche.niche_id}] Не указано название компании.")
    if not niche.city.strip():
        errors.append(f"[{niche.niche_id}] Не указан город.")
    if not niche.address.strip():
        errors.append(f"[{niche.niche_id}] Не указан адрес.")
    if not niche.hours.strip():
        errors.append(f"[{niche.niche_id}] Не указан график работы.")
    if not niche.prices:
        errors.append(f"[{niche.niche_id}] Прайс пуст — нужна хотя бы 1 позиция.")
    if not niche.faq:
        errors.append(f"[{niche.niche_id}] Раздел FAQ пуст — нужен хотя бы 1 вопрос.")

    for idx, item in enumerate(niche.prices, start=1):
        if not item.name.strip():
            errors.append(f"[{niche.niche_id}] Пустое название позиции прайса #{idx}.")
        if item.price_from < 0 or item.price_to < 0:
            errors.append(f"[{niche.niche_id}] Отрицательная цена в позиции '{item.name}'.")
        if item.price_to > 0 and item.price_to < item.price_from:
            errors.append(
                f"[{niche.niche_id}] Верхняя цена меньше нижней в позиции '{item.name}'."
            )

    for idx, faq in enumerate(niche.faq, start=1):
        if not faq.question.strip() or not faq.answer.strip():
            errors.append(f"[{niche.niche_id}] Пустой вопрос или ответ в FAQ #{idx}.")

    c = niche.calc
    if c.unit_min <= 0 or c.unit_max < c.unit_min:
        errors.append(f"[{niche.niche_id}] Некорректный диапазон единиц ({c.unit_min}..{c.unit_max}).")
    if not c.step1_options or not c.step2_options or not c.step3_options:
        errors.append(f"[{niche.niche_id}] Калькулятор должен содержать варианты на всех 3 шагах.")
    if c.round_step <= 0:
        errors.append(f"[{niche.niche_id}] Шаг округления round_step должен быть > 0.")

    for opt in (*c.step1_options, *c.step2_options, *c.step3_options):
        if opt.value < 0:
            errors.append(f"[{niche.niche_id}] Отрицательный коэффициент в опции '{opt.label}'.")

    if errors:
        raise KnowledgeValidationError("Ошибки таблицы знаний:\n- " + "\n- ".join(errors))
