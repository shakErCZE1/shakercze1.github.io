"""Запуск Telegram-адаптера (Long Polling + готовность к Webhook)."""

from __future__ import annotations

import logging

from aiogram import Bot, Dispatcher
from aiogram.webhook.aiohttp_server import SimpleRequestHandler, setup_application
from aiohttp import web

from adapters.telegram.handlers import create_telegram_router
from config import Settings
from core.engine import BotEngine

logger = logging.getLogger(__name__)


def build_telegram_app(settings: Settings, engine: BotEngine) -> tuple[Bot, Dispatcher]:
    """Создаёт пару Bot + Dispatcher для запуска в Polling или Webhook."""
    if not settings.tg_bot_token:
        raise ValueError("Не задан TG_BOT_TOKEN")
    bot = Bot(token=settings.tg_bot_token)
    dp = Dispatcher()
    dp.include_router(create_telegram_router(engine, settings))
    return bot, dp


async def run_telegram_polling(settings: Settings, engine: BotEngine) -> None:
    """Запускает Telegram-бота в режиме Long Polling."""
    bot, dp = build_telegram_app(settings, engine)
    me = await bot.get_me()
    if me.username and not settings.bot_username:
        settings.bot_username = me.username
    logger.info("Telegram-бот запущен: @%s", me.username)
    await bot.delete_webhook(drop_pending_updates=False)
    try:
        await dp.start_polling(bot)
    finally:
        await bot.session.close()


def create_telegram_webhook_app(
    settings: Settings,
    engine: BotEngine,
    path: str = "/webhook/telegram",
) -> web.Application:
    """Готовит aiohttp-приложение для запуска Telegram-бота через Webhook на VPS."""
    bot, dp = build_telegram_app(settings, engine)
    app = web.Application()
    handler = SimpleRequestHandler(
        dispatcher=dp,
        bot=bot,
        secret_token=settings.tg_webhook_secret or None,
    )
    handler.register(app, path=path)
    setup_application(app, dp, bot=bot)
    return app
