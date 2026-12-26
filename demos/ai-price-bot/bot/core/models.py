"""Модели единого события и исходящего сообщения (не зависят от мессенджера)."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class InlineButton:
    """Кнопка в inline-клавиатуре для Telegram и MAX."""

    text: str
    callback_data: str = ""
    url: str = ""
    request_contact: bool = False


@dataclass
class DocumentPayload:
    """Вложенный файл (PDF-смета или CSV-отчёт)."""

    filename: str
    content: bytes
    caption: str = ""


@dataclass
class IncomingEvent:
    """Нормализованное входящее событие из Telegram, MAX или CLI-симулятора."""

    channel: str  # "telegram" | "max" | "cli"
    user_id: int
    chat_id: int
    username: str = ""
    full_name: str = ""
    text: str = ""
    callback_data: str = ""
    start_payload: str = ""
    contact_phone: str = ""
    is_admin_override: bool = False


@dataclass
class OutgoingMessage:
    """Исходящее сообщение движка, которое адаптер отобразит в нужном мессенджере."""

    text: str
    buttons: list[list[InlineButton]] = field(default_factory=list)
    document: DocumentPayload | None = None
    ask_contact: bool = False
    contact_cancel_label: str = "Отмена"
    remove_reply_keyboard: bool = False
    target_chat_id: int | None = None
    target_channel: str | None = None
    is_admin_alert: bool = False
    parse_mode: str = ""


@dataclass
class EngineResponse:
    """Ответ движка: список сообщений пользователю и (опционально) реальному админу."""

    messages: list[OutgoingMessage] = field(default_factory=list)
    admin_alerts: list[OutgoingMessage] = field(default_factory=list)
    callback_toast: str = ""
