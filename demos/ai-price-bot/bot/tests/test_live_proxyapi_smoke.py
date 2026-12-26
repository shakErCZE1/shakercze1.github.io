"""Живой дымовой тест ProxyAPI (запускается только при RUN_LIVE_LLM=1)."""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from config import PRESETS_DIR, load_settings
from knowledge.loader import KnowledgeRegistry
from llm.router import LLMRouter
from storage.db import Database


@pytest.mark.asyncio
@pytest.mark.skipif(os.getenv("RUN_LIVE_LLM") != "1", reason="Живой вызов ProxyAPI включается флагом RUN_LIVE_LLM=1")
async def test_live_proxyapi_smoke(tmp_path: Path):
    settings = load_settings()
    assert settings.proxyapi_key, "Не задан PROXYAPI_KEY в локальном .env"
    settings.llm_provider = "proxyapi"
    settings.daily_llm_budget_rub = 5.0

    db = Database(tmp_path / "live_smoke.db")
    await db.connect()
    try:
        registry = KnowledgeRegistry(PRESETS_DIR)
        niche = registry.get("kitchen")
        ctx = registry.build_price_context(niche)
        router = LLMRouter(settings, db)

        # 1. Вопрос строго по прайсу
        r_ok = await router.answer_question(niche, ctx, "Есть ли рассрочка на кухню и какие сроки изготовления?")
        assert r_ok.used_fallback is False, f"ProxyAPI не ответил: {r_ok.error}"
        assert "рассроч" in r_ok.text.lower() or "месяц" in r_ok.text.lower()

        # 2. Каверзный вопрос вне таблицы -> честная эскалация без фантазий
        r_esc = await router.answer_question(
            niche, ctx, "Делаете ли вы доставку вертолётом в Антарктиду и сколько это точно стоит?"
        )
        assert r_esc.used_fallback is False, f"ProxyAPI не ответил: {r_esc.error}"
        assert r_esc.escalate is True

        spend = await db.get_daily_llm_spend_rub()
        print(f"LIVE_PROXYAPI_OK model={r_ok.model} spend_rub={spend:.5f} ok_len={len(r_ok.text)} esc={r_esc.escalate}")
        assert spend >= 0.0
        assert spend < 1.5
    finally:
        await db.close()
