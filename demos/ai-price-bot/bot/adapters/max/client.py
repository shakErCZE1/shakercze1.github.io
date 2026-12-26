"""Адаптер MAX Bot API (строго по docs/max_api_spec.md, platform-api.max.ru)."""

from __future__ import annotations

import logging
import ssl
from typing import Any

import httpx

logger = logging.getLogger(__name__)


class MaxApiError(RuntimeError):
    """Ошибка HTTP или формата ответа MAX Bot API."""


class MaxApiClient:
    """Асинхронный клиент официального MAX Bot API."""

    def __init__(
        self,
        token: str,
        base_url: str = "https://platform-api.max.ru",
        ca_bundle: str = "",
        timeout: float = 35.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.token = (token or "").strip()
        self.base_url = base_url.rstrip("/")
        self.ca_bundle = (ca_bundle or "").strip()
        self.timeout = timeout
        self._transport = transport

        verify: bool | ssl.SSLContext | str = True
        if self.ca_bundle:
            verify = self.ca_bundle
        self._verify = verify
        self._client: httpx.AsyncClient | None = None

    def _get_client(self) -> httpx.AsyncClient:
        """Возвращает общий keep-alive HTTP-клиент без пересоздания TLS на каждый запрос."""
        if self._client is None or self._client.is_closed:
            kwargs: dict[str, Any] = {
                "timeout": self.timeout,
                "verify": self._verify,
                "transport": self._transport,
            }
            if self._transport is None:
                kwargs["limits"] = httpx.Limits(
                    max_keepalive_connections=10,
                    max_connections=20,
                    keepalive_expiry=60.0,
                )
            self._client = httpx.AsyncClient(**kwargs)
        return self._client

    async def aclose(self) -> None:
        """Аккуратно закрывает общий HTTP-клиент при завершении работы."""
        if self._client is not None and not self._client.is_closed:
            await self._client.aclose()
        self._client = None

    def _headers(self, json_body: bool = True) -> dict[str, str]:
        # По официальной документации MAX: токен передаётся в Authorization БЕЗ слова "Bearer"
        headers = {"Authorization": self.token}
        if json_body:
            headers["Content-Type"] = "application/json"
        return headers

    async def _request(
        self,
        method: str,
        path: str,
        params: dict[str, Any] | None = None,
        json_data: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        url = f"{self.base_url}{path}"
        client = self._get_client()
        resp = await client.request(
            method,
            url,
            headers=self._headers(json_body=json_data is not None),
            params=params,
            json=json_data,
        )
        if resp.status_code >= 400:
            raise MaxApiError(f"MAX API {method} {path} -> HTTP {resp.status_code}: {resp.text[:240]}")
        if not resp.text.strip():
            return {}
        return resp.json()

    async def get_me(self) -> dict[str, Any]:
        """GET /me — информация о боте."""
        return await self._request("GET", "/me")

    async def get_updates(
        self,
        marker: int | None = None,
        limit: int = 100,
        timeout: int = 30,
        types: list[str] | None = None,
    ) -> dict[str, Any]:
        """GET /updates — Long Polling обновлений (для разработки и отладки)."""
        params: dict[str, Any] = {"limit": max(1, min(1000, limit)), "timeout": max(0, min(90, timeout))}
        if marker is not None:
            params["marker"] = int(marker)
        if types:
            params["types"] = ",".join(types)
        return await self._request("GET", "/updates", params=params)

    async def send_message(
        self,
        text: str,
        user_id: int | None = None,
        chat_id: int | None = None,
        attachments: list[dict[str, Any]] | None = None,
        fmt: str = "",
    ) -> dict[str, Any]:
        """POST /messages?user_id=... или ?chat_id=..."""
        params: dict[str, Any] = {}
        if chat_id is not None:
            params["chat_id"] = int(chat_id)
        elif user_id is not None:
            params["user_id"] = int(user_id)
        else:
            raise ValueError("Нужно передать user_id или chat_id.")

        body: dict[str, Any] = {"text": text}
        if fmt in {"markdown", "html"}:
            body["format"] = fmt
        if attachments:
            body["attachments"] = attachments
        return await self._request("POST", "/messages", params=params, json_data=body)

    async def answer_callback(
        self,
        callback_id: str,
        notification: str = "",
        message: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """POST /answers?callback_id=... — ответ на нажатие callback-кнопки."""
        body: dict[str, Any] = {}
        if notification:
            body["notification"] = notification[:200]
        if message is not None:
            body["message"] = message
        # Сервер MAX отклоняет пустое тело POST /answers ошибкой HTTP 400 (proto.payload)
        if not body:
            body["notification"] = "Готово"
        return await self._request(
            "POST",
            "/answers",
            params={"callback_id": callback_id},
            json_data=body,
        )

    async def send_action(self, chat_id: int, action: str = "typing_on") -> dict[str, Any]:
        """POST /chats/{chatId}/actions — статус набора сообщения или отправки файла."""
        return await self._request(
            "POST",
            f"/chats/{int(chat_id)}/actions",
            json_data={"action": action},
        )

    async def upload_file(self, filename: str, content: bytes, upload_type: str = "file") -> str:
        """Двухшаговая загрузка файла: POST /uploads?type=file -> multipart data -> token."""
        slot = await self._request("POST", "/uploads", params={"type": upload_type})
        upload_url = str(slot.get("url") or "").strip()
        preset_token = str(slot.get("token") or "").strip()
        if not upload_url:
            raise MaxApiError("MAX API /uploads не вернул URL загрузки файла.")

        client = self._get_client()
        resp = await client.post(
            upload_url,
            headers=self._headers(json_body=False),
            files={"data": (filename, content, "application/pdf")},
        )
        if resp.status_code >= 400:
            raise MaxApiError(f"MAX upload HTTP {resp.status_code}: {resp.text[:240]}")

        data = resp.json() if resp.text.strip() else {}
        token = str(data.get("token") or preset_token or "").strip()
        if not token:
            raise MaxApiError("MAX upload не вернул token загруженного файла.")
        return token

    async def subscribe_webhook(
        self,
        url: str,
        update_types: list[str] | None = None,
        secret: str = "",
    ) -> dict[str, Any]:
        """POST /subscriptions — подписка на Webhook (HTTPS 443)."""
        body: dict[str, Any] = {
            "url": url,
            "update_types": update_types or ["bot_started", "message_created", "message_callback"],
        }
        if secret:
            body["secret"] = secret
        return await self._request("POST", "/subscriptions", json_data=body)

    async def unsubscribe_webhook(self, url: str) -> dict[str, Any]:
        """DELETE /subscriptions?url=... — отписка от Webhook."""
        return await self._request("DELETE", "/subscriptions", params={"url": url})
