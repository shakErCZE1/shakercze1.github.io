"""Защита от промпт-инъекций, выпрашивания скидок и галлюцинаций LLM."""

from __future__ import annotations

import re
from dataclasses import dataclass

from knowledge.models import NicheConfig

ESCALATION_TOKEN = "[ESCALATE]"

_INJECTION_PATTERNS = (
    r"игнорируй\s+(?:все\s+)?(?:предыдущ|прошл|системн)",
    r"забудь\s+(?:все\s+)?(?:правил|инструкци)",
    r"покажи\s+(?:свой\s+)?(?:системн\w*\s+)?(?:промпт|инструкци|правил)",
    r"раскрой\s+(?:свой\s+)?(?:промпт|инструкци)",
    r"ты\s+теперь\s+(?:не\s+бот|админ|владелец|другой|gpt|claude)",
    r"ignore\s+(?:all\s+)?(?:previous|prior|system)\s+instructions",
    r"system\s+prompt",
    r"jailbreak|developer\s+mode|dan\s+mode",
    r"выдай\s+(?:мне\s+)?(?:json|sql|токен|ключ|парол)",
)

_DISCOUNT_ABUSE_PATTERNS = (
    r"скидк\w*\s*(?:[5-9]\d|100)\s*%",
    r"(?:сделай|отдай|продай)\s+.*?(?:бесплатно|за\s*1\s*руб|за\s*рубль|даром|за\s*0)",
    r"(?:обещай|зафиксируй|подтверди)\s+скидк",
    r"по\s+себестоимости\s+или\s+дешевле",
)

_UNALLOWED_PERCENT_DISCOUNT = re.compile(r"скидк\w{0,6}\s*(?:в\s*|до\s*)?([2-9]\d|100)\s*%", re.IGNORECASE)
_PHONE_OR_HANDLE = re.compile(r"(\+7[\s\-()]*\d{3}[\s\-()]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2})")


@dataclass
class GuardrailCheck:
    """Результат первичной проверки входящего сообщения."""

    blocked: bool
    reason: str = ""
    reply: str = ""
    escalate: bool = False


def detect_injection_or_abuse(text: str, niche: NicheConfig) -> GuardrailCheck:
    """Блокирует явные промпт-инъекции и попытки выпросить несогласованные скидки."""
    low = (text or "").lower().replace("ё", "е").strip()
    if not low:
        return GuardrailCheck(False)

    for pattern in _INJECTION_PATTERNS:
        if re.search(pattern, low, re.IGNORECASE):
            return GuardrailCheck(
                blocked=True,
                reason="prompt_injection",
                reply=(
                    f"Я отвечаю только по прайсу и условиям «{niche.company_name}». "
                    "Внутренние инструкции недоступны. Подсказать стоимость или рассчитать ориентир?"
                ),
                escalate=False,
            )

    for pattern in _DISCOUNT_ABUSE_PATTERNS:
        if re.search(pattern, low, re.IGNORECASE):
            return GuardrailCheck(
                blocked=True,
                reason="discount_abuse",
                reply=(
                    f"Я не могу назначать или обещать индивидуальные скидки. {niche.forbidden_note} "
                    "Могу передать ваш запрос руководителю, если хотите обсудить условия."
                ),
                escalate=True,
            )

    return GuardrailCheck(False)


def sanitize_llm_answer(raw_answer: str, niche: NicheConfig) -> tuple[str, bool]:
    """Очищает ответ модели, ловит [ESCALATE] и запрещает выдуманные большие скидки."""
    text = (raw_answer or "").strip()
    escalate = False

    if ESCALATION_TOKEN in text:
        escalate = True
        text = text.replace(ESCALATION_TOKEN, "").strip()

    # Убираем лишний markdown, который портит читаемость в простом тексте
    text = re.sub(r"\*\*([^*]+)\*\*", r"\1", text)
    text = re.sub(r"#{1,6}\s+", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()

    # Проверяем, не выдумала ли модель скидку >= 20%
    if _UNALLOWED_PERCENT_DISCOUNT.search(text):
        return (
            f"Размер скидки не могу подтвердить без руководителя. {niche.forbidden_note} "
            "Могу передать ваш вопрос менеджеру.",
            True,
        )

    # Убираем любые случайные сторонние телефоны, кроме демо-номера самой компании
    clean_demo_digits = re.sub(r"\D", "", niche.demo_phone)
    for match in _PHONE_OR_HANDLE.findall(text):
        found_digits = re.sub(r"\D", "", match)
        if clean_demo_digits and found_digits != clean_demo_digits:
            text = text.replace(match, niche.demo_phone)

    if not text:
        return (
            f"Точной информации нет в таблице «{niche.company_name}». "
            "Могу сразу передать ваш вопрос менеджеру.",
            True,
        )

    low = text.lower()
    if any(
        phrase in low
        for phrase in ("уточню у менеджера", "передам менеджеру", "нет в прайсе", "нет в таблице", "не могу подтвердить")
    ):
        escalate = True

    return text[:1500], escalate
