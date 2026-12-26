"""Long Polling цикл для MAX Bot API (GET /updates с отслеживанием marker)."""

from __future__ import annotations

import asyncio
import logging

from adapters.max.adapter import MaxAdapter

logger = logging.getLogger(__name__)


async def run_max_polling(adapter: MaxAdapter, timeout: int = 30) -> None:
    """Получает события MAX через GET /updates с сохранением marker."""
    me = await adapter.client.get_me()
    logger.info("MAX-бот запущен: %s", me.get("username") or me.get("name") or me.get("user_id"))

    marker: int | None = None
    while True:
        try:
            data = await adapter.client.get_updates(
                marker=marker,
                limit=100,
                timeout=timeout,
                types=["bot_started", "message_created", "message_callback"],
            )
            updates = data.get("updates") or []
            for upd in updates:
                await adapter.process_update(upd)
            next_marker = data.get("marker")
            if next_marker is not None:
                marker = int(next_marker)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("Ошибка Long Polling MAX: %s", exc)
            await asyncio.sleep(3.0)
