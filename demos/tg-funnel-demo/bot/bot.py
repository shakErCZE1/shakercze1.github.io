"""Точка входа Telegram-бота воронки на aiogram 3.x."""

import asyncio
from contextlib import suppress
import logging
import sys
from aiogram import Bot, Dispatcher
from aiogram.fsm.storage.memory import MemoryStorage

from config import load_config
from db import init_db
from handlers import router
from scheduler import followup_scheduler_loop


async def main() -> int:
    """Инициализирует окружение, БД, планировщик дожима и запускает polling."""
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    config = load_config()
    if not config.bot_token or "EXAMPLE_PLACEHOLDER" in config.bot_token:
        print(
            "Ошибка: не задан рабочий BOT_TOKEN.\n"
            "Скопируйте .env.example в .env и укажите токен, полученный от @BotFather.",
            file=sys.stderr,
        )
        return 1

    await init_db(config.db_path)

    bot = Bot(token=config.bot_token)
    dp = Dispatcher(storage=MemoryStorage())
    dp.workflow_data["config"] = config
    dp.include_router(router)

    scheduler_task = asyncio.create_task(
        followup_scheduler_loop(
            bot=bot,
            db_path=config.db_path,
            interval_seconds=config.scheduler_interval_seconds,
            delay_seconds=config.followup_delay_seconds,
        )
    )

    try:
        await dp.start_polling(bot)
    finally:
        scheduler_task.cancel()
        with suppress(asyncio.CancelledError):
            await scheduler_task
        await bot.session.close()

    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
