"""Тесты адаптеров Telegram (aiogram) и MAX Bot API (platform-api.max.ru)."""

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
    answer_bodies: list[dict] = []
    action_bodies: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append((request.method, str(request.url), request.headers.get("Authorization", "")))
        if request.url.path == "/me":
            return httpx.Response(200, json={"user_id": 1, "username": "se1000020335_bot"})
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
            body = json.loads(request.content.decode("utf-8"))
            assert body and ("message" in body or "notification" in body), f"Empty /answers body: {body}"
            answer_bodies.append(body)
            return httpx.Response(200, json={"success": True})
        if request.url.path.endswith("/actions"):
            action_bodies.append(json.loads(request.content.decode("utf-8")))
            return httpx.Response(200, json={"success": True})
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    client = MaxApiClient(token="SECRET_MAX_TOKEN", base_url="https://platform-api.max.ru", transport=transport)

    me = await client.get_me()
    assert me["username"] == "se1000020335_bot"
    upd = await client.get_updates(marker=10, timeout=5)
    assert upd["marker"] == 11
    tok = await client.upload_file("test.pdf", b"%PDF-1.4")
    assert tok == "tok_pdf_123"

    # Пустой вызов answer_callback никогда не должен отправлять {}
    await client.answer_callback("cb_nonempty")
    assert answer_bodies[-1] == {"notification": "Готово"}

    # Проверка отсутствия префикса "Bearer"
    for _, _, auth in calls:
        assert auth == "SECRET_MAX_TOKEN"
        assert not auth.startswith("Bearer ")

    # Проверка сквозного прохождения события calc:pdf через MaxAdapter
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
        assert action_bodies[-1] == {"action": "sending_file"}
        assert answer_bodies[-1].get("notification")
    finally:
        await db.close()


@pytest.mark.asyncio
async def test_max_calc_edits_in_place_and_shows_selection(tmp_path: Path):
    answers: list[dict] = []
    messages: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/answers":
            body = json.loads(request.content.decode("utf-8"))
            assert body and ("message" in body or "notification" in body)
            answers.append(body)
            return httpx.Response(200, json={"success": True})
        if request.url.path == "/messages":
            messages.append(json.loads(request.content.decode("utf-8")))
            return httpx.Response(200, json={"message": {"body": {"mid": "m_out"}}})
        if request.url.path.endswith("/actions"):
            return httpx.Response(200, json={"success": True})
        return httpx.Response(404)

    client = MaxApiClient(token="TOK", transport=httpx.MockTransport(handler))
    db = Database(tmp_path / "calc_max.db")
    await db.connect()
    try:
        settings = Settings(llm_provider="fallback", demo_mode=True)
        engine = BotEngine(settings, KnowledgeRegistry(PRESETS_DIR), db, LLMRouter(settings, db))
        adapter = MaxAdapter(client, engine)

        for cb_id, payload in (("cb1", "calc_u:3"), ("cb2", "calc_1:corner"), ("cb3", "calc_2:enamel")):
            await adapter.process_update(
                {
                    "update_type": "message_callback",
                    "callback": {"callback_id": cb_id, "payload": payload, "user": {"user_id": 55, "name": "Тест"}},
                    "message": {"recipient": {"chat_id": 55}},
                }
            )

        assert messages == []
        assert len(answers) == 3
        assert "Выбрано: 3 пог. м" in answers[0]["message"]["text"]
        assert "Шаг 2 из 4" in answers[0]["message"]["text"]
        assert "Выбрано: 3 пог. м ·" in answers[1]["message"]["text"]
        assert "Шаг 3 из 4" in answers[1]["message"]["text"]
        assert "Шаг 4 из 4" in answers[2]["message"]["text"]
    finally:
        await db.close()


@pytest.mark.asyncio
async def test_max_answer_fallback_and_multi_message_notification(tmp_path: Path):
    answers: list[dict] = []
    messages: list[dict] = []
    fail_first_message_answer = {"flag": True}

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/answers":
            body = json.loads(request.content.decode("utf-8"))
            assert body and ("message" in body or "notification" in body)
            answers.append(body)
            if "message" in body and fail_first_message_answer["flag"]:
                fail_first_message_answer["flag"] = False
                return httpx.Response(400, json={"code": "proto.payload", "message": "edit failed"})
            return httpx.Response(200, json={"success": True})
        if request.url.path == "/messages":
            messages.append(json.loads(request.content.decode("utf-8")))
            return httpx.Response(200, json={"message": {"body": {"mid": "m_out"}}})
        if request.url.path.endswith("/actions"):
            return httpx.Response(200, json={"success": True})
        return httpx.Response(404)

    client = MaxApiClient(token="TOK", transport=httpx.MockTransport(handler))
    db = Database(tmp_path / "fb_max.db")
    await db.connect()
    try:
        settings = Settings(llm_provider="fallback", demo_mode=True)
        engine = BotEngine(settings, KnowledgeRegistry(PRESETS_DIR), db, LLMRouter(settings, db))
        adapter = MaxAdapter(client, engine)

        # 1. Ошибка edit через POST /answers -> fallback notification + POST /messages
        await adapter.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "cb_fb", "payload": "calc_u:3", "user": {"user_id": 66, "name": "Тест"}},
                "message": {"recipient": {"chat_id": 66}},
            }
        )
        assert "message" in answers[0]
        assert answers[1] == {"notification": "Готово"}
        assert len(messages) == 1
        assert "Шаг 2 из 4" in messages[0]["text"]

        # 2. DEMO_MODE rev:skip_contact возвращает 2 сообщения (ответ + карточка владельцу) -> только notification
        answers.clear()
        messages.clear()
        await adapter.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "cb_rev1", "payload": "rev:kitchen:2", "user": {"user_id": 66, "name": "Тест"}},
                "message": {"recipient": {"chat_id": 66}},
            }
        )
        await adapter.process_update(
            {
                "update_type": "message_created",
                "message": {
                    "sender": {"user_id": 66, "name": "Тест", "is_bot": False},
                    "recipient": {"chat_id": 66},
                    "body": {"text": "Скрипит петля"},
                },
            }
        )
        answers.clear()
        messages.clear()
        await adapter.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "cb_skip", "payload": "rev:skip_contact", "user": {"user_id": 66, "name": "Тест"}},
                "message": {"recipient": {"chat_id": 66}},
            }
        )
        assert len(answers) == 1
        assert answers[0].get("notification")
        assert len(messages) == 2
    finally:
        await db.close()


@pytest.mark.asyncio
async def test_max_admin_split_ids_and_demo_links(tmp_path: Path):
    s_split = Settings(
        admin_max_user_id=100001,
        admin_max_chat_id=200002,
        bot_username="SibPriceDemoBot",
        max_bot_username="se1000020335_bot",
        llm_provider="fallback",
        demo_mode=True,
    )
    assert s_split.is_admin("max", 100001) is True
    assert s_split.is_admin("max", 200002) is False

    s_fallback = Settings(admin_max_chat_id=200002)
    assert s_fallback.is_admin("max", 200002) is True

    sent_params: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/messages":
            sent_params.append(request.url.query.decode("utf-8"))
            return httpx.Response(200, json={"message": {"body": {"mid": "m_adm"}}})
        if request.url.path == "/answers":
            return httpx.Response(200, json={"success": True})
        if request.url.path.endswith("/actions"):
            return httpx.Response(200, json={"success": True})
        return httpx.Response(404)

    db = Database(tmp_path / "adm_max.db")
    await db.connect()
    try:
        engine = BotEngine(s_split, KnowledgeRegistry(PRESETS_DIR), db, LLMRouter(s_split, db))
        links = await engine.handle(parse_max_update(
            {
                "update_type": "message_created",
                "message": {
                    "sender": {"user_id": 100001, "name": "Владелец", "is_bot": False},
                    "recipient": {"chat_id": 200002},
                    "body": {"text": "/demo_links"},
                },
            }
        )[0])
        links_txt = links.messages[0].text
        assert "https://t.me/SibPriceDemoBot?start=kitchen" in links_txt
        assert "https://max.ru/se1000020335_bot?start=kitchen" in links_txt
        assert "https://max.ru/se1000020335_bot?start=review_kitchen" in links_txt

        # При заданном admin_chat_id алерт уходит через chat_id=...
        client = MaxApiClient(token="TOK", transport=httpx.MockTransport(handler))
        adapter_chat = MaxAdapter(client, engine, admin_chat_id=200002, admin_user_id=100001)
        await adapter_chat.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "r1", "payload": "rev:kitchen:1", "user": {"user_id": 91, "name": "Клиент"}},
                "message": {"recipient": {"chat_id": 91}},
            }
        )
        await adapter_chat.process_update(
            {
                "update_type": "message_created",
                "message": {
                    "sender": {"user_id": 91, "name": "Клиент", "is_bot": False},
                    "recipient": {"chat_id": 91},
                    "body": {"text": "Опоздали"},
                },
            }
        )
        sent_params.clear()
        await adapter_chat.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "r2", "payload": "rev:skip_contact", "user": {"user_id": 91, "name": "Клиент"}},
                "message": {"recipient": {"chat_id": 91}},
            }
        )
        assert any("chat_id=200002" in q for q in sent_params)

        # Если задан только admin_user_id -> алерт уходит через user_id=...
        sent_params.clear()
        adapter_user = MaxAdapter(client, engine, admin_chat_id=0, admin_user_id=100001)
        await adapter_user.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "r3", "payload": "rev:okna:2", "user": {"user_id": 92, "name": "Клиент"}},
                "message": {"recipient": {"chat_id": 92}},
            }
        )
        await adapter_user.process_update(
            {
                "update_type": "message_created",
                "message": {
                    "sender": {"user_id": 92, "name": "Клиент", "is_bot": False},
                    "recipient": {"chat_id": 92},
                    "body": {"text": "Продувает"},
                },
            }
        )
        sent_params.clear()
        await adapter_user.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "r4", "payload": "rev:skip_contact", "user": {"user_id": 92, "name": "Клиент"}},
                "message": {"recipient": {"chat_id": 92}},
            }
        )
        assert any("user_id=100001" in q for q in sent_params)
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


@pytest.mark.asyncio
async def test_max_client_keepalive_reuse_and_selective_actions(tmp_path: Path):
    actions: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/actions"):
            body = json.loads(request.content.decode("utf-8"))
            actions.append(body["action"])
            return httpx.Response(200, json={"success": True})
        if request.url.path == "/me":
            return httpx.Response(200, json={"user_id": 1, "username": "se1000020335_bot"})
        if request.url.path == "/answers":
            return httpx.Response(200, json={"success": True})
        if request.url.path == "/uploads":
            return httpx.Response(200, json={"url": "https://upload.max.test/file"})
        if request.url.host == "upload.max.test":
            return httpx.Response(200, json={"token": "tok_pdf_keep"})
        if request.url.path == "/messages":
            return httpx.Response(200, json={"message": {"body": {"mid": "m_out"}}})
        return httpx.Response(404)

    client = MaxApiClient(token="TOK", transport=httpx.MockTransport(handler))
    db = Database(tmp_path / "keepalive_max.db")
    await db.connect()
    try:
        # 1. Один и тот же экземпляр httpx.AsyncClient переиспользуется между запросами
        await client.get_me()
        first_http_client = client._client
        assert first_http_client is not None
        assert not first_http_client.is_closed
        await client.get_me()
        assert client._client is first_http_client

        # 2. Быстрый callback (calc_u:3) НЕ дёргает /actions;
        #    calc:pdf дёргает sending_file; свободный текст дёргает typing_on
        settings = Settings(llm_provider="fallback", demo_mode=True)
        engine = BotEngine(settings, KnowledgeRegistry(PRESETS_DIR), db, LLMRouter(settings, db))
        adapter = MaxAdapter(client, engine)

        await adapter.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "cb_fast", "payload": "calc_u:3", "user": {"user_id": 77, "name": "Тест"}},
                "message": {"recipient": {"chat_id": 77}},
            }
        )
        assert actions == []

        await adapter.process_update(
            {
                "update_type": "message_callback",
                "callback": {"callback_id": "cb_pdf", "payload": "calc:pdf", "user": {"user_id": 77, "name": "Тест"}},
                "message": {"recipient": {"chat_id": 77}},
            }
        )
        assert actions == ["sending_file"]

        await adapter.process_update(
            {
                "update_type": "message_created",
                "message": {
                    "sender": {"user_id": 77, "name": "Тест", "is_bot": False},
                    "recipient": {"chat_id": 77},
                    "body": {"text": "Есть ли рассрочка?"},
                },
            }
        )
        assert actions == ["sending_file", "typing_on"]

        # 3. Корректное закрытие общего клиента
        await client.aclose()
        assert first_http_client.is_closed
        assert client._client is None
    finally:
        await client.aclose()
        await db.close()
