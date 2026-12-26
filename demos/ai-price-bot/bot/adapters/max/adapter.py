"""Преобразование событий MAX Bot API в единый IncomingEvent и обратная сериализация."""

from __future__ import annotations

import logging
import re
from typing import Any

from adapters.max.client import MaxApiClient
from core.engine import BotEngine
from core.models import IncomingEvent, InlineButton, OutgoingMessage

logger = logging.getLogger(__name__)

_VCF_TEL_RE = re.compile(r"TEL[^:]*:([^\r\n]+)", re.IGNORECASE)


def parse_vcf_phone(vcf_info: str) -> str:
    """Извлекает телефон из строки vCard (ContactAttachmentPayload.vcf_info / vcfInfo)."""
    match = _VCF_TEL_RE.search(vcf_info or "")
    if not match:
        return ""
    return match.group(1).strip()


def build_max_inline_keyboard(rows: list[list[InlineButton]], ask_contact: bool = False) -> list[dict[str, Any]]:
    """Собирает вложение inline_keyboard для MAX API (callback / link / request_contact)."""
    buttons_matrix: list[list[dict[str, Any]]] = []
    if ask_contact:
        buttons_matrix.append([{"type": "request_contact", "text": "Поделиться номером телефона"}])

    for row in rows:
        max_row: list[dict[str, Any]] = []
        for btn in row:
            if btn.request_contact:
                max_row.append({"type": "request_contact", "text": btn.text})
            elif btn.url:
                max_row.append({"type": "link", "text": btn.text, "url": btn.url})
            elif btn.callback_data:
                max_row.append({"type": "callback", "text": btn.text, "payload": btn.callback_data})
        if max_row:
            buttons_matrix.append(max_row)

    if not buttons_matrix:
        return []
    return [{"type": "inline_keyboard", "payload": {"buttons": buttons_matrix}}]


def parse_max_update(update: dict[str, Any]) -> tuple[IncomingEvent | None, str]:
    """Парсит входящий Update MAX в (IncomingEvent, callback_id)."""
    utype = str(update.get("update_type") or "").strip()

    if utype == "bot_started":
        user = update.get("user") or {}
        uid = int(user.get("user_id") or update.get("chat_id") or 0)
        chat_id = int(update.get("chat_id") or uid)
        if not uid:
            return None, ""
        return (
            IncomingEvent(
                channel="max",
                user_id=uid,
                chat_id=chat_id,
                username=str(user.get("username") or ""),
                full_name=str(user.get("name") or user.get("first_name") or ""),
                start_payload=str(update.get("payload") or "kitchen"),
            ),
            "",
        )

    if utype == "message_callback":
        cb = update.get("callback") or {}
        user = cb.get("user") or update.get("user") or {}
        msg = update.get("message") or {}
        recipient = msg.get("recipient") or {}
        uid = int(user.get("user_id") or 0)
        chat_id = int(update.get("chat_id") or recipient.get("chat_id") or uid)
        callback_id = str(cb.get("callback_id") or update.get("callback_id") or "")
        payload = str(cb.get("payload") or update.get("payload") or "")
        if not uid or not callback_id:
            return None, ""
        return (
            IncomingEvent(
                channel="max",
                user_id=uid,
                chat_id=chat_id,
                username=str(user.get("username") or ""),
                full_name=str(user.get("name") or user.get("first_name") or ""),
                callback_data=payload,
            ),
            callback_id,
        )

    if utype == "message_created":
        msg = update.get("message") or {}
        sender = msg.get("sender") or {}
        if sender.get("is_bot"):
            return None, ""
        recipient = msg.get("recipient") or {}
        body = msg.get("body") or {}
        uid = int(sender.get("user_id") or 0)
        chat_id = int(update.get("chat_id") or recipient.get("chat_id") or uid)
        if not uid:
            return None, ""

        text = str(body.get("text") or "").strip()
        contact_phone = ""
        for att in (body.get("attachments") or []):
            if str(att.get("type") or "") == "contact":
                att_payload = att.get("payload") or {}
                vcf = str(att_payload.get("vcf_info") or att_payload.get("vcfInfo") or "")
                contact_phone = parse_vcf_phone(vcf)
                break

        return (
            IncomingEvent(
                channel="max",
                user_id=uid,
                chat_id=chat_id,
                username=str(sender.get("username") or ""),
                full_name=str(sender.get("name") or sender.get("first_name") or ""),
                text=text,
                contact_phone=contact_phone,
            ),
            "",
        )

    return None, ""


class MaxAdapter:
    """Связывает MaxApiClient с единым BotEngine."""

    def __init__(
        self,
        client: MaxApiClient,
        engine: BotEngine,
        admin_chat_id: int = 0,
        admin_user_id: int = 0,
    ) -> None:
        self.client = client
        self.engine = engine
        self.admin_chat_id = int(admin_chat_id or 0)
        self.admin_user_id = int(admin_user_id or 0)

    def _build_message_payload(self, msg: OutgoingMessage) -> dict[str, Any]:
        """Собирает payload сообщения (text + inline_keyboard) для POST /answers."""
        return {
            "text": msg.text,
            "attachments": build_max_inline_keyboard(msg.buttons, ask_contact=msg.ask_contact),
        }

    async def _send_outgoing(
        self,
        chat_id: int | None,
        msg: OutgoingMessage,
        user_id: int | None = None,
    ) -> None:
        attachments = build_max_inline_keyboard(msg.buttons, ask_contact=msg.ask_contact)
        if msg.document is not None:
            token = await self.client.upload_file(msg.document.filename, msg.document.content)
            attachments.insert(0, {"type": "file", "payload": {"token": token}})
        await self.client.send_message(
            text=msg.text,
            user_id=user_id,
            chat_id=chat_id,
            attachments=attachments or None,
        )

    async def process_update(self, update: dict[str, Any]) -> bool:
        """Обрабатывает одно входящее событие MAX; возвращает True если событие распознано."""
        event, callback_id = parse_max_update(update)
        if event is None:
            return False

        action = ""
        if event.callback_data == "calc:pdf":
            action = "sending_file"
        elif not callback_id and event.text and not event.text.startswith("/"):
            action = "typing_on"
        if action:
            try:
                await self.client.send_action(event.chat_id, action)
            except Exception:
                pass

        response = await self.engine.handle(event)
        sent_via_answer = False

        if callback_id:
            can_edit_in_place = (
                len(response.messages) == 1
                and response.messages[0].document is None
                and not response.messages[0].ask_contact
            )
            if can_edit_in_place:
                try:
                    await self.client.answer_callback(
                        callback_id=callback_id,
                        notification=response.callback_toast or "",
                        message=self._build_message_payload(response.messages[0]),
                    )
                    sent_via_answer = True
                except Exception as exc:
                    logger.warning(
                        "Ошибка редактирования через POST /answers для %s, делаем fallback: %s",
                        callback_id,
                        exc,
                    )
                    try:
                        await self.client.answer_callback(
                            callback_id=callback_id,
                            notification=response.callback_toast or "Готово",
                        )
                    except Exception as fallback_exc:
                        logger.warning("Ошибка fallback POST /answers для %s: %s", callback_id, fallback_exc)
            else:
                try:
                    await self.client.answer_callback(
                        callback_id=callback_id,
                        notification=response.callback_toast or "Готово",
                    )
                except Exception as exc:
                    logger.warning("Ошибка POST /answers для %s: %s", callback_id, exc)

        if not sent_via_answer:
            for msg in response.messages:
                await self._send_outgoing(event.chat_id, msg)

        if self.admin_chat_id or self.admin_user_id:
            for alert in response.admin_alerts:
                try:
                    if self.admin_chat_id:
                        await self._send_outgoing(self.admin_chat_id, alert)
                    else:
                        await self._send_outgoing(None, alert, user_id=self.admin_user_id)
                except Exception as exc:
                    logger.warning("Не удалось отправить сигнал владельцу в MAX: %s", exc)
        return True
