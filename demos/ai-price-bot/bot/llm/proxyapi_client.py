"""Клиент ProxyAPI в формате Gemini generateContent с учётом cost_rub."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from llm.base import LLMResponse

logger = logging.getLogger(__name__)


def _estimate_cost_rub(prompt_tokens: int, completion_tokens: int, model: str) -> float:
    """Резервная оценка стоимости, если ProxyAPI не прислал usageMetadata.cost_rub."""
    if "flash-lite" in model:
        return (prompt_tokens * 0.000012) + (completion_tokens * 0.000048)
    return (prompt_tokens * 0.00005) + (completion_tokens * 0.00018)


class ProxyApiGeminiClient:
    """Вызывает https://api.proxyapi.ru/v1beta/models/{model}:generateContent."""

    def __init__(
        self,
        api_key: str,
        base_url: str = "https://api.proxyapi.ru",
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
        model: str = "gemini-3.5-flash-lite",
        history: list[dict[str, str]] | None = None,
    ) -> LLMResponse:
        if not self.api_key:
            return LLMResponse(
                text="",
                provider="proxyapi",
                model=model,
                error="Не задан PROXYAPI_KEY",
            )

        url = f"{self.base_url}/v1beta/models/{model}:generateContent"
        contents: list[dict[str, Any]] = []
        for msg in (history or [])[-6:]:
            role = "model" if msg.get("role") == "assistant" else "user"
            txt = str(msg.get("text") or "").strip()
            if txt:
                contents.append({"role": role, "parts": [{"text": txt[:1200]}]})
        contents.append({"role": "user", "parts": [{"text": user_prompt}]})

        payload: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": {
                "maxOutputTokens": 420,
                "temperature": 0.25,
            },
        }
        if "flash-lite" in model:
            payload["generationConfig"]["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}

        try:
            async with httpx.AsyncClient(timeout=self.timeout, transport=self._transport) as client:
                resp = await client.post(
                    url,
                    headers={
                        "Content-Type": "application/json",
                        "x-goog-api-key": self.api_key,
                    },
                    json=payload,
                )
        except Exception as exc:
            logger.warning("Сетевая ошибка ProxyAPI (%s): %s", model, exc)
            return LLMResponse(
                text="",
                provider="proxyapi",
                model=model,
                error=f"Сетевая ошибка ProxyAPI: {exc}",
            )

        if resp.status_code != 200:
            snippet = resp.text[:220].replace("\n", " ")
            logger.warning("ProxyAPI HTTP %s (%s): %s", resp.status_code, model, snippet)
            return LLMResponse(
                text="",
                provider="proxyapi",
                model=model,
                error=f"ProxyAPI HTTP {resp.status_code}",
            )

        try:
            body = resp.json()
        except Exception:
            return LLMResponse(
                text="",
                provider="proxyapi",
                model=model,
                error="Некорректный JSON от ProxyAPI",
            )

        usage = body.get("usageMetadata") or {}
        prompt_tokens = int(usage.get("promptTokenCount") or 0)
        completion_tokens = int(usage.get("candidatesTokenCount") or 0)
        raw_cost = usage.get("cost_rub")
        if raw_cost is None:
            raw_cost = usage.get("cost")
        try:
            cost_rub = float(raw_cost) if raw_cost is not None else _estimate_cost_rub(
                prompt_tokens, completion_tokens, model
            )
        except (ValueError, TypeError):
            cost_rub = _estimate_cost_rub(prompt_tokens, completion_tokens, model)

        candidates = body.get("candidates") or []
        parts = (candidates[0].get("content") or {}).get("parts") or [] if candidates else []
        text = "".join(
            str(p.get("text") or "")
            for p in parts
            if isinstance(p, dict) and not p.get("thought")
        ).strip()

        if not text:
            return LLMResponse(
                text="",
                provider="proxyapi",
                model=model,
                prompt_tokens=prompt_tokens,
                completion_tokens=completion_tokens,
                cost_rub=cost_rub,
                error="Пустой ответ от модели",
            )

        return LLMResponse(
            text=text,
            provider="proxyapi",
            model=model,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            cost_rub=cost_rub,
        )
