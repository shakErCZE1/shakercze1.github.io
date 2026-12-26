"""Прямой клиент Google Gemini API (альтернатива ProxyAPI через GEMINI_API_KEY)."""

from __future__ import annotations

import httpx

from llm.base import LLMResponse
from llm.proxyapi_client import ProxyApiGeminiClient


class DirectGeminiClient:
    """Переиспользует формат Gemini generateContent с прямым адресом Google API."""

    def __init__(
        self,
        api_key: str,
        timeout: float = 25.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._inner = ProxyApiGeminiClient(
            api_key=api_key,
            base_url="https://generativelanguage.googleapis.com",
            timeout=timeout,
            transport=transport,
        )

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        model: str = "gemini-2.5-flash-lite",
        history: list[dict[str, str]] | None = None,
    ) -> LLMResponse:
        res = await self._inner.generate(system_prompt, user_prompt, model=model, history=history)
        res.provider = "gemini"
        return res
