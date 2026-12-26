"""Тесты адаптеров Telegram (aiogram) и MAX Bot API (platform-api2.max.ru)."""

from __future__ import annotations

import json
from pathlib import Path

import httpx
import pytest
from aiohttp.test_utils import TestClient, TestServer

from adapters.max.adapter import MaxAdapter, parse_max_update, parse_vcf_phone
from adapters.max.client import MaxApiClient
from adapters.max.webhook import create_max_webhook_app, verify_max_secret
from adapters.telegram.keyboards import to_tg_inline_markup
from config import PRESETS_DIR, Settings
from core.engine import BotEngine
from core.models import InlineButton
from knowledge.loader import KnowledgeRegistry
from llm.router import LLMRouter
from storage.db import Database


def test_telegram_keyboard_conversion():
    markup = to_tg_inline_markup(
        [
            [InlineButton(text="Рассчитать", callback_data="calc:start")],
            [InlineButton(text="Яндекс Карты", url="https://yandex.ru/maps")],
        ]
    )
    assert markup is not None
    assert len(markup.inline_keyboard) == 2
    assert markup.inline_keyboard[0][0].callback_data == "calc:start"
    assert markup.inline_keyboard[1][0].url == "https://yandex.ru/maps"


def test_max_update_parsing_and_vcard():
    started, cb_id = parse_max_update(
        {
            "update_type": "bot_started",
            "chat_id": 500,
            "user": {"user_id": 500, "name": "Иван", "username": "ivan"},
            "payload": "okna",
        }
    )
    assert started is not None
    assert started.start_payload == "okna"
    assert cb_id == ""

    assert parse_vcf_phone("BEGIN:VCARD\nFN:Иван\nTEL;TYPE=CELL:+79990001122\nEND:VCARD") == "+79990001122"

    created, _ = parse_max_update(
        {
            "update_type": "message_created",
            "message": {
                "sender": {"user_id": 500, "name": "Иван", "is_bot": False},
                "recipient": {"chat_id": 500},
                "body": {
                    "mid": "m1",
                    "text": "",
                    "attachments": [{"type": "contact", "payload": {"vcfInfo": "TEL:+79001234567"}}],
                },
            },
        }
    )
    assert created is not None
    assert created.contact_phone == "+79001234567"

    cb_ev, cb_id2 = parse_max_update(
        {
            "update_type": "message_callback",
            "callback": {"callback_id": "cb_77", "payload": "calc:start", "user": {"user_id": 500, "name": "Иван"}},
            "message": {"recipient": {"chat_id": 500}},
        }
    )
    assert cb_ev is not None
    assert cb_ev.callback_data == "calc:start"
    assert cb_id2 == "cb_77"


@pytest.mark.asyncio
async def test_max_api_client_contract_and_adapter_flow(tmp_path: Path):
    calls: list[tuple[str, str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append((request.method, str(request.url), request.headers.get("Authorization", "")))
        if request.url.path == "/me":
            return httpx.Response(200, json={"user_id": 1, "username": "demo_max_bot"})
        if request.url.path == "/updates":
            assert "marker=10" in str(request.url)
            return httpx.Response(200, json={"updates": [], "marker": 11})
        if request.url.path == "/uploads":
            return httpx.Response(200, json={"url": "https://upload.max.test/file"})
        if request.url.host == "upload.max.test":
            return httpx.Response(200, json={"token": "tok_pdf_123"})
        if request.url.path == "/messages":
            body = json.loads(request.content.decode("utf-8"))
            assert "text" in body
            return httpx.Response(200, json={"message": {"body": {"mid": "m_out"}}})
        if request.url.path == "/answers":
            return httpx.Response(200, json={"success": True})
        if request.url.path.endswith("/actions"):
            return httpx.Response(200, json={"success": True})
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    client = MaxApiClient(token="SECRET_MAX_TOKEN", base_url="https://platform-api2.max.ru", transport=transport)

    me = await client.get_me()
    assert me["username"] == "demo_max_bot"
    upd = await client.get_updates(marker=10, timeout=5)
    assert upd["marker"] == 11
    tok = await client.upload_file("test.pdf", b"%PDF-1.4")
    assert tok == "tok_pdf_123"

    # Проверка отсутствия префикса "Bearer"
    for _, _, auth in calls:
        assert auth == "SECRET_MAX_TOKEN"
        assert not auth.startswith("Bearer ")

    # Проверка сквозного прохождения события через MaxAdapter
    db = Database(tmp_path / "max.db")
    await db.connect()
    try:
        settings = Settings(llm_provider="fallback", demo_mode=True)
        reg = KnowledgeRegistry(PRESETS_DIR)
        engine = BotEngine(settings, reg, db, LLMRouter(settings, db))
        adapter = MaxAdapter(client, engine)

        ok = await adapter.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "cb_pdf", "payload": "calc:pdf", "user": {"user_id": 777, "name": "Пётр"}},
                "message": {"recipient": {"chat_id": 777}},
            }
        )
        assert ok is True
        paths = [c[1] for c in calls]
        assert any("/answers?callback_id=cb_pdf" in p for p in paths)
        assert any("/uploads?type=file" in p for p in paths)
    finally:
        await db.close()


@pytest.mark.asyncio
async def test_max_webhook_secret_verification(tmp_path: Path):
    assert verify_max_secret("abc", "abc") is True
    assert verify_max_secret("wrong", "abc") is False
    assert verify_max_secret(None, "abc") is False

    db = Database(tmp_path / "wh.db")
    await db.connect()
    try:
        settings = Settings(llm_provider="fallback")
        engine = BotEngine(settings, KnowledgeRegistry(PRESETS_DIR), db, LLMRouter(settings, db))

        class _DummyMaxClient:
            async def send_action(self, *a, **kw):
                return {}

            async def answer_callback(self, *a, **kw):
                return {}

            async def send_message(self, *a, **kw):
                return {}

        adapter = MaxAdapter(_DummyMaxClient(), engine)
        app = create_max_webhook_app(adapter, secret="top_secret_42")
        async with TestClient(TestServer(app)) as cli:
            bad = await cli.post("/webhook/max", json={"update_type": "bot_started"})
            assert bad.status == 403

            good = await cli.post(
                "/webhook/max",
                headers={"X-Max-Bot-Api-Secret": "top_secret_42"},
                json={
                    "update_type": "bot_started",
                    "chat_id": 12,
                    "user": {"user_id": 12, "name": "Тест"},
                    "payload": "kitchen",
                },
            )
            assert good.status == 200
    finally:
        await db.close()
