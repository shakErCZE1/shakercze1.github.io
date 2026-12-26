"""Webhook-сервер для MAX Bot API с проверкой X-Max-Bot-Api-Secret."""

from __future__ import annotations

import hmac
import logging

from aiohttp import web

from adapters.max.adapter import MaxAdapter

logger = logging.getLogger(__name__)


def verify_max_secret(received: str | None, expected: str) -> bool:
    """Безопасное сравнение секрета заголовка X-Max-Bot-Api-Secret."""
    if not expected:
        return True
    if not received:
        return False
    return hmac.compare_digest(received.strip(), expected.strip())


def create_max_webhook_app(
    adapter: MaxAdapter,
    secret: str = "",
    path: str = "/webhook/max",
) -> web.Application:
    """Создаёт aiohttp-приложение для приёма Webhook-событий от MAX."""
    app = web.Application()

    async def handle_webhook(request: web.Request) -> web.Response:
        header_secret = request.headers.get("X-Max-Bot-Api-Secret")
        if not verify_max_secret(header_secret, secret):
            logger.warning("Отклонён запрос MAX Webhook: неверный X-Max-Bot-Api-Secret")
            return web.json_response({"ok": False, "error": "forbidden"}, status=403)
        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid_json"}, status=400)
        await adapter.process_update(payload)
        return web.json_response({"ok": True})

    app.router.add_post(path, handle_webhook)
    return app
