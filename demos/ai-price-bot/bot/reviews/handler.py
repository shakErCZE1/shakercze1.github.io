"""Модуль перехвата плохих отзывов по QR (4-5 -> карты, 1-3 -> приватный сигнал владельцу)."""

from __future__ import annotations

from core.models import InlineButton
from knowledge.models import NicheConfig


def build_rating_keyboard(niche_id: str) -> list[list[InlineButton]]:
    """Кнопки выбора оценки от 1 до 5."""
    return [
        [
            InlineButton(text="1 ★", callback_data=f"rev:{niche_id}:1"),
            InlineButton(text="2 ★", callback_data=f"rev:{niche_id}:2"),
            InlineButton(text="3 ★", callback_data=f"rev:{niche_id}:3"),
            InlineButton(text="4 ★", callback_data=f"rev:{niche_id}:4"),
            InlineButton(text="5 ★", callback_data=f"rev:{niche_id}:5"),
        ],
        [InlineButton(text="В меню", callback_data="menu:home")],
    ]


def build_positive_maps_keyboard(niche: NicheConfig) -> list[list[InlineButton]]:
    """Кнопки перехода на Яндекс Карты и 2ГИС для оценок 4-5."""
    rows: list[list[InlineButton]] = []
    if niche.yandex_maps_url:
        rows.append([InlineButton(text="Оставить отзыв на Яндекс Картах", url=niche.yandex_maps_url)])
    if niche.twogis_url:
        rows.append([InlineButton(text="Оставить отзыв в 2ГИС", url=niche.twogis_url)])
    rows.append([InlineButton(text="В главное меню", callback_data="menu:home")])
    return rows


def format_review_alert(niche: NicheConfig, review: dict) -> str:
    """Карточка перехваченного негативного отзыва для владельца."""
    return (
        f"ПЕРЕХВАТ НЕГАТИВНОГО ОТЗЫВА #{review['id']}\n"
        f"Компания: {niche.company_name}\n"
        f"Оценка: {review['rating']} из 5\n"
        f"Канал: {review['channel'].upper()}\n"
        f"Контакт клиента: {review['contact'] or 'не указан'}\n"
        f"Комментарий: {review['comment'] or 'без комментария'}\n\n"
        "Отзыв не ушёл на Яндекс Карты / 2ГИС — можно связаться с клиентом лично и решить вопрос."
    )
