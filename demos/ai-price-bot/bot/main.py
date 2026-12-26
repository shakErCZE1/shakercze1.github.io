"""Единая точка запуска живого бота (Telegram + MAX поверх одного BotEngine)."""

from __future__ import annotations

import asyncio
import logging

from adapters.max.adapter import MaxAdapter
from adapters.max.client import MaxApiClient
from adapters.max.polling import run_max_polling
from adapters.telegram.bot import run_telegram_polling
from config import Settings, load_settings
from core.engine import BotEngine
from knowledge.loader import KnowledgeRegistry
from llm.router import LLMRouter
from storage.db import Database


async def build_runtime(settings: Settings) -> tuple[BotEngine, Database, KnowledgeRegistry]:
    """Инициализирует SQLite, реестр прайсов, маршрутизатор ИИ и единый движок."""
    db = Database(settings.db_path)
    await db.connect()
    registry = KnowledgeRegistry(
        presets_dir=settings.presets_dir,
        default_niche=settings.default_niche,
        external_source_url=settings.knowledge_source_url,
    )
    if settings.knowledge_source_url:
        res = await registry.reload()
        if not res["ok"]:
            logging.warning("Внешняя таблица знаний не загрузилась: %s", res["error"])
    llm_router = LLMRouter(settings=settings, db=db)
    engine = BotEngine(settings=settings, registry=registry, db=db, llm_router=llm_router)
    return engine, db, registry


async def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    settings = load_settings()
    engine, db, _ = await build_runtime(settings)

    tasks: list[asyncio.Task] = []
    max_client: MaxApiClient | None = None
    try:
        if settings.tg_bot_token:
            tasks.append(asyncio.create_task(run_telegram_polling(settings, engine), name="telegram"))
        else:
            logging.info("TG_BOT_TOKEN не задан — Telegram-адаптер пропущен.")

        if settings.max_bot_token:
            max_client = MaxApiClient(
                token=settings.max_bot_token,
                base_url=settings.max_api_base_url,
                ca_bundle=settings.max_ca_bundle,
            )
            max_adapter = MaxAdapter(
                client=max_client,
                engine=engine,
                admin_chat_id=settings.admin_max_chat_id,
                admin_user_id=settings.admin_max_user_id,
            )
            tasks.append(asyncio.create_task(run_max_polling(max_adapter), name="max"))
        else:
            logging.info("MAX_BOT_TOKEN не задан — MAX-адаптер работает в режиме готовности (код и тесты активны).")

        if not tasks:
            logging.warning(
                "Ни один токен мессенджера не задан. Заполните TG_BOT_TOKEN / MAX_BOT_TOKEN в .env "
                "или используйте python tools/local_chat_simulator.py для локальной проверки."
            )
            return

        await asyncio.gather(*tasks)
    finally:
        for t in tasks:
            t.cancel()
        if max_client is not None:
            await max_client.aclose()
        await db.close()


if __name__ == "__main__":
    asyncio.run(main())
