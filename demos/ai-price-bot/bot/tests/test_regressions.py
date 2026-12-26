"""Регрессионные тесты по итогам независимого аудита."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path
from unittest.mock import AsyncMock

import pytest
from aiogram.types import InlineKeyboardMarkup, ReplyKeyboardMarkup, ReplyKeyboardRemove

from adapters.telegram.handlers import _deliver_response
from config import BOT_ROOT, PRESETS_DIR, Settings
from core.engine import BotEngine
from core.models import EngineResponse, IncomingEvent, InlineButton, OutgoingMessage
from knowledge.loader import KnowledgeRegistry
from llm.router import LLMRouter
from storage.db import Database


@pytest.mark.asyncio
async def test_review_skip_contact_callback_and_text_saves_review(tmp_path: Path):
    db = Database(tmp_path / "rev.db")
    await db.connect()
    try:
        settings = Settings(llm_provider="fallback", demo_mode=True, admin_telegram_id=999000)
        engine = BotEngine(settings, KnowledgeRegistry(PRESETS_DIR), db, LLMRouter(settings, db))

        # Сценарий 1: кнопка «Без контакта» (callback rev:skip_contact)
        await engine.handle(IncomingEvent("telegram", 101, 101, start_payload="review_kitchen"))
        await engine.handle(IncomingEvent("telegram", 101, 101, callback_data="rev:kitchen:2"))
        ask = await engine.handle(IncomingEvent("telegram", 101, 101, text="Плохо отрегулировали фасад"))
        assert ask.messages[0].ask_contact is True
        assert ask.messages[0].contact_cancel_label == "Без контакта"
        assert ask.messages[0].buttons[0][0].callback_data == "rev:skip_contact"

        done_cb = await engine.handle(IncomingEvent("telegram", 101, 101, callback_data="rev:skip_contact"))
        assert done_cb.messages[0].remove_reply_keyboard is True
        assert len(done_cb.admin_alerts) == 1
        assert "ПЕРЕХВАТ НЕГАТИВНОГО ОТЗЫВА" in done_cb.admin_alerts[0].text

        # Сценарий 2: текстовое нажатие Reply-кнопки «Без контакта»
        await engine.handle(IncomingEvent("telegram", 102, 102, start_payload="review_okna"))
        await engine.handle(IncomingEvent("telegram", 102, 102, callback_data="rev:okna:1"))
        await engine.handle(IncomingEvent("telegram", 102, 102, text="Сквозняк после монтажа"))
        done_txt = await engine.handle(IncomingEvent("telegram", 102, 102, text="Без контакта"))
        assert done_txt.messages[0].remove_reply_keyboard is True
        assert len(done_txt.admin_alerts) == 1

        stats = await db.get_admin_stats()
        assert stats["reviews_intercepted"] == 2
    finally:
        await db.close()


@pytest.mark.asyncio
async def test_lead_contact_cancel_by_text_removes_keyboard(tmp_path: Path):
    db = Database(tmp_path / "cancel.db")
    await db.connect()
    try:
        settings = Settings(llm_provider="fallback", demo_mode=True)
        engine = BotEngine(settings, KnowledgeRegistry(PRESETS_DIR), db, LLMRouter(settings, db))

        await engine.handle(IncomingEvent("telegram", 201, 201, callback_data="lead:start"))
        await engine.handle(IncomingEvent("telegram", 201, 201, text="Иван"))
        cancelled = await engine.handle(IncomingEvent("telegram", 201, 201, text="Отмена"))
        assert cancelled.messages[0].remove_reply_keyboard is True
        assert await db.list_recent_leads(10) == []
    finally:
        await db.close()


@pytest.mark.asyncio
async def test_telegram_deliver_ask_contact_and_remove_keyboard():
    fake_bot = AsyncMock()

    # 1. ask_contact включает и request_contact, и кнопку пропуска/отмены
    resp_ask = EngineResponse(
        messages=[
            OutgoingMessage(
                text="Оставьте контакт",
                ask_contact=True,
                contact_cancel_label="Без контакта",
            )
        ]
    )
    await _deliver_response(fake_bot, 777, resp_ask)
    sent_markup = fake_bot.send_message.call_args.kwargs["reply_markup"]
    assert isinstance(sent_markup, ReplyKeyboardMarkup)
    flat_texts = [btn.text for row in sent_markup.keyboard for btn in row]
    assert "Поделиться номером телефона" in flat_texts
    assert "Без контакта" in flat_texts

    # 2. remove_reply_keyboard=True при наличии inline-кнопок сначала шлёт ReplyKeyboardRemove, затем InlineKeyboardMarkup
    fake_bot.send_message.reset_mock()
    resp_done = EngineResponse(
        messages=[
            OutgoingMessage(
                text="Спасибо, принято!",
                buttons=[[InlineButton(text="В меню", callback_data="menu:home")]],
                remove_reply_keyboard=True,
            )
        ]
    )
    await _deliver_response(fake_bot, 777, resp_done)
    assert fake_bot.send_message.call_count == 2
    first_markup = fake_bot.send_message.call_args_list[0].kwargs["reply_markup"]
    second_markup = fake_bot.send_message.call_args_list[1].kwargs["reply_markup"]
    assert isinstance(first_markup, ReplyKeyboardRemove)
    assert isinstance(second_markup, InlineKeyboardMarkup)


@pytest.mark.asyncio
async def test_calc_pdf_rate_limit(tmp_path: Path):
    db = Database(tmp_path / "pdf_rl.db")
    await db.connect()
    try:
        settings = Settings(llm_provider="fallback", demo_mode=True)
        engine = BotEngine(settings, KnowledgeRegistry(PRESETS_DIR), db, LLMRouter(settings, db))

        r1 = await engine.handle(IncomingEvent("telegram", 301, 301, callback_data="calc:pdf"))
        r2 = await engine.handle(IncomingEvent("telegram", 301, 301, callback_data="calc:pdf"))
        r3 = await engine.handle(IncomingEvent("telegram", 301, 301, callback_data="calc:pdf"))

        assert r1.messages[0].document is not None and r1.messages[0].document.content.startswith(b"%PDF")
        assert r2.messages[0].document is not None and r2.messages[0].document.content.startswith(b"%PDF")
        assert r3.messages[0].document is None
        assert "слишком частые" in r3.messages[0].text.lower()
    finally:
        await db.close()


@pytest.mark.asyncio
async def test_demo_mode_cannot_update_foreign_lead_status(tmp_path: Path):
    db = Database(tmp_path / "auth.db")
    await db.connect()
    try:
        settings = Settings(llm_provider="fallback", demo_mode=True, admin_telegram_id=999000)
        engine = BotEngine(settings, KnowledgeRegistry(PRESETS_DIR), db, LLMRouter(settings, db))

        lead = await db.create_lead(
            channel="telegram",
            external_user_id=5001,
            niche_id="kitchen",
            client_name="Анна",
            contact="@anna_test",
            summary="Тест",
        )
        lid = lead["id"]

        # Чужой не-админ в DEMO_MODE не может менять статус
        denied = await engine.handle(
            IncomingEvent("telegram", 5002, 5002, callback_data=f"lead_st:{lid}:closed")
        )
        assert denied.callback_toast == "Нет доступа"
        assert (await db.get_lead(lid))["status"] == "new"

        # Автор заявки в DEMO_MODE может обновить свою заявку
        own = await engine.handle(
            IncomingEvent("telegram", 5001, 5001, callback_data=f"lead_st:{lid}:in_progress")
        )
        assert (await db.get_lead(lid))["status"] == "in_progress"
        assert "В работе" in own.messages[0].text

        # Владелец (admin) может обновить любую заявку
        adm = await engine.handle(
            IncomingEvent("telegram", 999000, 999000, callback_data=f"lead_st:{lid}:closed")
        )
        assert (await db.get_lead(lid))["status"] == "closed"
        assert "Закрыта" in adm.messages[0].text
    finally:
        await db.close()


def test_cli_simulator_clean_eof_exit():
    proc = subprocess.run(
        [sys.executable, str(BOT_ROOT / "tools" / "local_chat_simulator.py")],
        input="",
        text=True,
        capture_output=True,
        timeout=15,
        cwd=str(BOT_ROOT),
        encoding="utf-8",
        errors="replace",
    )
    assert proc.returncode == 0
    assert "Traceback" not in proc.stderr
    assert "EOFError" not in proc.stderr


@pytest.mark.asyncio
async def test_telegram_deliver_edits_calc_step_with_fallback():
    fake_bot = AsyncMock()
    fake_msg = AsyncMock()
    resp = EngineResponse(
        messages=[
            OutgoingMessage(
                text="Выбрано: 3 пог. м\n\nШаг 2 из 4. Выберите форму кухни",
                buttons=[[InlineButton(text="Угловая", callback_data="calc_1:corner")]],
            )
        ]
    )

    await _deliver_response(fake_bot, 777, resp, edit_message=fake_msg)
    fake_msg.edit_text.assert_awaited_once()
    fake_bot.send_message.assert_not_awaited()

    # Fallback на send_message, если Telegram не разрешил редактирование
    fake_msg.edit_text.reset_mock()
    fake_msg.edit_text.side_effect = RuntimeError("message can't be edited")
    await _deliver_response(fake_bot, 777, resp, edit_message=fake_msg)
    fake_bot.send_message.assert_awaited_once()
