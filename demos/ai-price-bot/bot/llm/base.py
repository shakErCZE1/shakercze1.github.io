"""Общие типы и интерфейс провайдеров нейросети."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


@dataclass
class LLMResponse:
    """Унифицированный ответ от LLM или запасного поиска."""

    text: str
    provider: str
    model: str
    prompt_tokens: int = 0
    completion_tokens: int = 0
    cost_rub: float = 0.0
    used_fallback: bool = False
    escalate: bool = False
    error: str = ""


class LLMProviderClient(Protocol):
    """Интерфейс сменного провайдера LLM."""

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        model: str,
        history: list[dict[str, str]] | None = None,
    ) -> LLMResponse:
        """Выполняет генерацию ответа по прайсу и FAQ."""
        ...
