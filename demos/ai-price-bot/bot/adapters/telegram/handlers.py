"""Роутер aiogram 3.x поверх единого BotEngine."""

from __future__ import annotations

import logging

from aiogram import Bot, F, Router
from aiogram.enums import ChatAction
from aiogram.types import BufferedInputFile, CallbackQuery, Message, ReplyKeyboardRemove

from adapters.telegram.keyboards import build_contact_reply_keyboard, to_tg_inline_markup
from config import Settings
from core.engine import BotEngine
from core.models import EngineResponse, IncomingEvent

logger = logging.getLogger(__name__)


async def _deliver_response(
    bot: Bot,
    chat_id: int,
    response: EngineResponse,
    admin_chat_id: int = 0,
    edit_message: Message | None = None,
) -> None:
    """Отправляет пользователю (и при необходимости владельцу) ответы движка."""
    for idx, msg in enumerate(response.messages):
        reply_markup = to_tg_inline_markup(msg.buttons)

        if msg.document is not None:
            doc = BufferedInputFile(msg.document.content, filename=msg.document.filename)
            await bot.send_document(
                chat_id=chat_id,
                document=doc,
                caption=msg.document.caption or msg.text,
                reply_markup=reply_markup,
            )
            continue

        if msg.ask_contact:
            await bot.send_message(
                chat_id=chat_id,
                text=msg.text,
                reply_markup=build_contact_reply_keyboard(msg.contact_cancel_label or "Отмена"),
            )
            continue

        if msg.remove_reply_keyboard:
            if reply_markup is not None:
                await bot.send_message(
                    chat_id=chat_id,
                    text=msg.text,
                    reply_markup=ReplyKeyboardRemove(),
                )
                await bot.send_message(
                    chat_id=chat_id,
                    text="Выберите следующее действие:",
                    reply_markup=reply_markup,
                )
            else:
                await bot.send_message(
                    chat_id=chat_id,
                    text=msg.text,
                    reply_markup=ReplyKeyboardRemove(),
                )
            continue

        # Обновляем карточку статуса или шаг калькулятора на месте при нажатии inline-кнопок
        msg_upper = msg.text.upper()
        if idx == 0 and edit_message is not None and ("СТАТУС:" in msg_upper or "ШАГ " in msg_upper):
            try:
                await edit_message.edit_text(text=msg.text, reply_markup=reply_markup)
                continue
            except Exception:
                pass

        await bot.send_message(
            chat_id=chat_id,
            text=msg.text,
            reply_markup=reply_markup or ReplyKeyboardRemove(),
        )

    if admin_chat_id:
        for alert in response.admin_alerts:
            try:
                await bot.send_message(
                    chat_id=admin_chat_id,
                    text=alert.text,
                    reply_markup=to_tg_inline_markup(alert.buttons),
                )
            except Exception as exc:
                logger.warning("Не удалось доставить уведомление админу %s: %s", admin_chat_id, exc)


def create_telegram_router(engine: BotEngine, settings: Settings) -> Router:
    """Создаёт роутер aiogram 3.x для всех текстовых, контактных и callback-событий."""
    router = Router(name="ai_price_bot")

    @router.message(F.contact)
    async def on_contact(message: Message, bot: Bot) -> None:
        user = message.from_user
        if not user or not message.contact:
            return
        event = IncomingEvent(
            channel="telegram",
            user_id=user.id,
            chat_id=message.chat.id,
            username=user.username or "",
            full_name=user.full_name or "",
            contact_phone=message.contact.phone_number or "",
        )
        res = await engine.handle(event)
        await _deliver_response(bot, message.chat.id, res, admin_chat_id=settings.admin_telegram_id)

    @router.message(F.text)
    async def on_text(message: Message, bot: Bot) -> None:
        user = message.from_user
        if not user:
            return
        text = (message.text or "").strip()
        start_payload = ""
        if text.startswith("/start "):
            start_payload = text.split(maxsplit=1)[1].strip()

        try:
            await bot.send_chat_action(chat_id=message.chat.id, action=ChatAction.TYPING)
        except Exception:
            pass

        event = IncomingEvent(
            channel="telegram",
            user_id=user.id,
            chat_id=message.chat.id,
            username=user.username or "",
            full_name=user.full_name or "",
            text=text,
            start_payload=start_payload,
        )
        res = await engine.handle(event)
        await _deliver_response(bot, message.chat.id, res, admin_chat_id=settings.admin_telegram_id)

    @router.callback_query()
    async def on_callback(callback: CallbackQuery, bot: Bot) -> None:
        user = callback.from_user
        if not user or not callback.message:
            await callback.answer()
            return
        data = callback.data or ""
        if data == "calc:pdf":
            try:
                await bot.send_chat_action(chat_id=callback.message.chat.id, action=ChatAction.UPLOAD_DOCUMENT)
            except Exception:
                pass
        event = IncomingEvent(
            channel="telegram",
            user_id=user.id,
            chat_id=callback.message.chat.id,
            username=user.username or "",
            full_name=user.full_name or "",
            callback_data=data,
        )
        res = await engine.handle(event)
        await callback.answer(res.callback_toast or None)
        edit_msg = callback.message if data.startswith(("lead_st:", "calc_u:", "calc_1:", "calc_2:")) else None
        await _deliver_response(
            bot,
            callback.message.chat.id,
            res,
            admin_chat_id=settings.admin_telegram_id,
            edit_message=edit_msg,
        )

    return router
