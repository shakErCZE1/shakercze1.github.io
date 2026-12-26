"""Запасной детерминированный поиск по прайсу и FAQ без участия нейросети."""

from __future__ import annotations

import re
from dataclasses import dataclass

from knowledge.models import NicheConfig

_STOP_WORDS = {
    "как", "что", "где", "когда", "есть", "ли", "или", "под", "для", "про", "при",
    "это", "вас", "вам", "у", "в", "на", "по", "с", "к", "о", "из", "и", "а", "но",
    "сколько", "стоит", "цена", "цены", "можно", "нужно", "подскажите", "скажите",
    "здравствуйте", "привет", "добрый", "день", "вечер", "пожалуйста",
}


def _tokens(text: str) -> list[str]:
    clean = (text or "").lower().replace("ё", "е")
    words = re.findall(r"[a-zа-я0-9]+", clean)
    return [w for w in words if len(w) >= 2 and w not in _STOP_WORDS]


def _stem_match(token: str, candidate: str) -> bool:
    if token == candidate:
        return True
    # Для похожих форм одного слова проверяем совпадение 5-символьного префикса
    # при умеренной разнице длины (чтобы «проектируете» не срабатывало на «проект»)
    if min(len(token), len(candidate)) < 5:
        return False
    if abs(len(token) - len(candidate)) > 3:
        return False
    return token[:5] == candidate[:5]


@dataclass
class FallbackResult:
    """Результат локального поиска по таблице."""

    found: bool
    text: str


def search_knowledge_base(niche: NicheConfig, query: str) -> FallbackResult:
    """Ищет релевантный ответ в FAQ, прайсе, адресе и графике без ИИ."""
    q_low = (query or "").lower().replace("ё", "е")
    q_tokens = _tokens(query)

    # Прямые контакты / график / адрес / гарантия
    if any(w in q_low for w in ("адрес", "где находитесь", "как доехать", "офис", "салон")):
        return FallbackResult(
            True,
            f"Адрес «{niche.company_name}»: {niche.address}.\nГрафик: {niche.hours}.\nТелефон (демо): {niche.demo_phone}.",
        )
    if any(w in q_low for w in ("график", "часы работы", "до скольки", "режим работы", "выходн")):
        return FallbackResult(
            True,
            f"Мы работаем: {niche.hours}.\nАдрес: {niche.address}.",
        )

    best_faq_score = 0
    best_faq = None
    for item in niche.faq:
        kw_tokens = [k.lower().replace("ё", "е") for k in item.keywords]
        doc_tokens = _tokens(item.question) + _tokens(item.answer)
        score = 0
        for qt in q_tokens:
            if any(_stem_match(qt, kw) for kw in kw_tokens):
                score += 3
            elif any(_stem_match(qt, dt) for dt in doc_tokens):
                score += 1
        if score > best_faq_score:
            best_faq_score = score
            best_faq = item

    if best_faq is not None and best_faq_score >= 3:
        return FallbackResult(True, best_faq.answer)

    # Поиск по позициям прайса
    matched_prices = []
    for item in niche.prices:
        doc_tokens = _tokens(f"{item.category} {item.name} {item.notes}")
        score = sum(1 for qt in q_tokens if any(_stem_match(qt, dt) for dt in doc_tokens))
        if score >= 1:
            matched_prices.append((score, item))

    matched_prices.sort(key=lambda pair: pair[0], reverse=True)
    if matched_prices and matched_prices[0][0] >= 2:
        top = [p for _, p in matched_prices[:3]]
        lines = [f"По актуальному прайсу «{niche.company_name}»:"]
        for p in top:
            p_str = (
                f"{int(p.price_from):,} ₽".replace(",", " ")
                if p.price_from == p.price_to
                else f"{int(p.price_from):,}–{int(p.price_to):,} ₽".replace(",", " ")
            )
            lines.append(f"• {p.name}: {p_str} / {p.unit}")
        lines.append("")
        lines.append("Чтобы получить точную вилку под ваши параметры, нажмите «Рассчитать стоимость».")
        return FallbackResult(True, "\n".join(lines))

    return FallbackResult(
        False,
        f"Точного ответа на этот вопрос нет в таблице прайса «{niche.company_name}». "
        "Чтобы не вводить вас в заблуждение, могу сразу передать вопрос менеджеру с историей переписки.",
    )
