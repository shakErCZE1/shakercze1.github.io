"""Построение Telegram-клавиатур из единых моделей движка."""

from __future__ import annotations

from aiogram.types import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    ReplyKeyboardMarkup,
)

from core.models import InlineButton


def to_tg_inline_markup(rows: list[list[InlineButton]]) -> InlineKeyboardMarkup | None:
    """Конвертирует абстрактные кнопки движка в InlineKeyboardMarkup aiogram."""
    if not rows:
        return None
    tg_rows: list[list[InlineKeyboardButton]] = []
    for row in rows:
        tg_row: list[InlineKeyboardButton] = []
        for btn in row:
            if btn.url:
                tg_row.append(InlineKeyboardButton(text=btn.text, url=btn.url))
            elif btn.callback_data:
                tg_row.append(InlineKeyboardButton(text=btn.text, callback_data=btn.callback_data))
        if tg_row:
            tg_rows.append(tg_row)
    return InlineKeyboardMarkup(inline_keyboard=tg_rows) if tg_rows else None


def build_contact_reply_keyboard(cancel_label: str = "Отмена") -> ReplyKeyboardMarkup:
    """Одноразовая клавиатура с кнопкой отправки номера и отменой/пропуском."""
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text="Поделиться номером телефона", request_contact=True)],
            [KeyboardButton(text=cancel_label)],
        ],
        resize_keyboard=True,
        one_time_keyboard=True,
    )
