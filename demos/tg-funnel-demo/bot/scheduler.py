"""Фоновый планировщик 24-часового автодожима для незавершённых лидов."""

import asyncio
import logging
from pathlib import Path
from aiogram import Bot
from aiogram.exceptions import TelegramBadRequest, TelegramForbiddenError
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup

from db import get_due_followups, mark_followup_sent


logger = logging.getLogger(__name__)


def build_followup_text(lead: dict) -> str:
    """Формирует персональное follow-up сообщение в зависимости от ветки и этапа."""
    branch = lead.get("branch")
    status = lead.get("status")

    if branch == "scale":
        branch_hint = (
            "Вы выбрали трек «Масштабирование бизнеса». "
            "Мы подготовили дополнительный расчёт окупаемости автоворонки для снижения CPL."
        )
    elif branch == "launch":
        branch_hint = (
            "Вы выбрали трек «Запуск с нуля». "
            "Держим в резерве пошаговый шаблон структуры первого лид-магнита."
        )
    else:
        branch_hint = "Вы начали знакомство с демо-воронкой «Вектор Роста», но не дошли до финала."

    if status == "pdf_received":
        action_hint = (
            "Вы уже забрали PDF-гайд — если остались вопросы по внедрению под ваш проект, "
            "запишитесь на бесплатный 20-минутный разбор."
        )
    else:
        action_hint = (
            "Вы ещё не забрали практический PDF-гайд. "
            "Подтвердите подписку на канал в 1 клик или сразу оставьте заявку на разбор."
        )

    return f"Напоминание через 24 часа от «Вектор Роста».\n\n{branch_hint}\n\n{action_hint}"


def build_followup_keyboard(lead: dict) -> InlineKeyboardMarkup:
    """Создаёт кнопки для follow-up сообщения."""
    buttons: list[list[InlineKeyboardButton]] = []
    if lead.get("status") != "pdf_received":
        buttons.append(
            [InlineKeyboardButton(text="Проверить подписку и забрать PDF", callback_data="sub:check")]
        )
    buttons.append(
        [InlineKeyboardButton(text="Записаться на консультацию", callback_data="consult:start")]
    )
    return InlineKeyboardMarkup(inline_keyboard=buttons)


async def process_due_followups(
    bot: Bot,
    db_path: str | Path,
    now_ts: float | None = None,
    delay_seconds: int = 86400,
) -> list[int]:
    """Отправляет автодожим всем подходящим лидам и возвращает список их user_id."""
    due_leads = await get_due_followups(
        db_path=db_path,
        now_ts=now_ts,
        delay_seconds=delay_seconds,
    )
    sent_user_ids: list[int] = []

    for lead in due_leads:
        user_id = int(lead["user_id"])
        text = build_followup_text(lead)
        keyboard = build_followup_keyboard(lead)
        try:
            await bot.send_message(chat_id=user_id, text=text, reply_markup=keyboard)
        except (TelegramForbiddenError, TelegramBadRequest) as exc:
            logger.warning("Не удалось отправить дожим user_id=%s: %s", user_id, exc)
            continue

        await mark_followup_sent(db_path=db_path, user_id=user_id, now_ts=now_ts)
        sent_user_ids.append(user_id)

    return sent_user_ids


async def followup_scheduler_loop(
    bot: Bot,
    db_path: str | Path,
    interval_seconds: int = 60,
    delay_seconds: int = 86400,
) -> None:
    """Периодически проверяет базу данных и отправляет отложенные дожимы."""
    while True:
        try:
            sent_ids = await process_due_followups(
                bot=bot,
                db_path=db_path,
                delay_seconds=delay_seconds,
            )
            if sent_ids:
                logger.info("Отправлен автодожим +24ч пользователям: %s", sent_ids)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.exception("Ошибка в цикле планировщика автодожима: %s", exc)

        await asyncio.sleep(interval_seconds)
