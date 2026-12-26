"""OpenAI-совместимый клиент (для быстрого переключения провайдера через .env)."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from llm.base import LLMResponse

logger = logging.getLogger(__name__)


class OpenAICompatClient:
    """Работает с любым /chat/completions сервером (OpenAI, DeepSeek, VseGPT, Ollama)."""

    def __init__(
        self,
        api_key: str,
        base_url: str,
        timeout: float = 25.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.api_key = (api_key or "").strip()
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self._transport = transport

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        model: str = "gpt-4o-mini",
        history: list[dict[str, str]] | None = None,
    ) -> LLMResponse:
        if not self.api_key or not self.base_url:
            return LLMResponse(
                text="",
                provider="openai",
                model=model,
                error="Не заданы OPENAI_BASE_URL или OPENAI_API_KEY",
            )

        messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
        for msg in (history or [])[-6:]:
            role = "assistant" if msg.get("role") == "assistant" else "user"
            txt = str(msg.get("text") or "").strip()
            if txt:
                messages.append({"role": role, "content": txt[:1200]})
        messages.append({"role": "user", "content": user_prompt})

        try:
            async with httpx.AsyncClient(timeout=self.timeout, transport=self._transport) as client:
                resp = await client.post(
                    f"{self.base_url}/chat/completions",
                    headers={
                        "Content-Type": "application/json",
                        "Authorization": f"Bearer {self.api_key}",
                    },
                    json={"model": model, "messages": messages, "temperature": 0.25, "max_tokens": 420},
                )
        except Exception as exc:
            return LLMResponse(text="", provider="openai", model=model, error=str(exc))

        if resp.status_code != 200:
            return LLMResponse(
                text="", provider="openai", model=model, error=f"OpenAI-compat HTTP {resp.status_code}"
            )

        body: dict[str, Any] = resp.json()
        choices = body.get("choices") or []
        text = str(((choices[0].get("message") or {}).get("content") or "") if choices else "").strip()
        usage = body.get("usage") or {}
        prompt_tokens = int(usage.get("prompt_tokens") or 0)
        completion_tokens = int(usage.get("completion_tokens") or 0)
        cost_rub = (prompt_tokens * 0.000018) + (completion_tokens * 0.00006)
        return LLMResponse(
            text=text,
            provider="openai",
            model=model,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            cost_rub=cost_rub,
            error="" if text else "Пустой ответ от модели",
        )
