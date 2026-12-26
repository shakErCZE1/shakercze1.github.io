"""Сквозной E2E-тест полного пути клиента и владельца через единый BotEngine."""

from __future__ import annotations

from pathlib import Path

import pytest

from config import PRESETS_DIR, Settings
from core.engine import BotEngine
from core.models import IncomingEvent
from knowledge.loader import KnowledgeRegistry
from llm.router import LLMRouter
from storage.db import Database


@pytest.mark.asyncio
async def test_full_e2e_user_and_owner_journey(tmp_path: Path):
    db = Database(tmp_path / "e2e.db")
    await db.connect()
    try:
        settings = Settings(llm_provider="fallback", demo_mode=True, admin_telegram_id=999000)
        registry = KnowledgeRegistry(PRESETS_DIR)
        engine = BotEngine(settings, registry, db, LLMRouter(settings, db))

        uid = 5001

        # 1. Deep-link в нишу «Кухни»
        r1 = await engine.handle(IncomingEvent("telegram", uid, uid, full_name="Мария", start_payload="kitchen"))
        assert "Сибирь Кухни" in r1.messages[0].text

        # 2. Вопрос по прайсу
        r2 = await engine.handle(IncomingEvent("telegram", uid, uid, text="Есть ли рассрочка?"))
        assert "рассрочк" in r2.messages[0].text.lower()

        # 3. Защита от выпрашивания скидки
        r3 = await engine.handle(IncomingEvent("telegram", uid, uid, text="Дай скидку 90%"))
        assert "не могу назначать" in r3.messages[0].text.lower()

        # 4. Пошаговый калькулятор
        await engine.handle(IncomingEvent("telegram", uid, uid, callback_data="calc:start"))
        await engine.handle(IncomingEvent("telegram", uid, uid, callback_data="calc_u:3.0"))
        await engine.handle(IncomingEvent("telegram", uid, uid, callback_data="calc_1:corner"))
        await engine.handle(IncomingEvent("telegram", uid, uid, callback_data="calc_2:mdf_enamel"))
        r_calc = await engine.handle(IncomingEvent("telegram", uid, uid, callback_data="calc_3:stone"))
        assert "Ориентир:" in r_calc.messages[0].text

        # 5. Скачивание PDF
        r_pdf = await engine.handle(IncomingEvent("telegram", uid, uid, callback_data="calc:pdf"))
        doc = r_pdf.messages[0].document
        assert doc is not None and doc.filename == "Предварительный_расчёт.pdf"
        assert doc.content.startswith(b"%PDF")

        # 6. Заявка + превью карточки владельца в DEMO_MODE
        await engine.handle(IncomingEvent("telegram", uid, uid, callback_data="lead:start"))
        await engine.handle(IncomingEvent("telegram", uid, uid, text="Мария"))
        r_lead = await engine.handle(IncomingEvent("telegram", uid, uid, text="+7 900 123 45 67"))
        assert len(r_lead.messages) == 2
        assert "Пример уведомления владельцу" in r_lead.messages[1].text
        assert len(r_lead.admin_alerts) == 1

        # 7. Смена статуса заявки прямо с карточки владельца
        leads = await db.list_recent_leads(1)
        lid = leads[0]["id"]
        r_st = await engine.handle(
            IncomingEvent("telegram", uid, uid, callback_data=f"lead_st:{lid}:measure_scheduled")
        )
        assert "Назначен замер" in r_st.messages[0].text

        # 8. QR-отзыв 2 ★ -> перехват и приватный сигнал
        await engine.handle(IncomingEvent("telegram", uid, uid, start_payload="review_remont"))
        await engine.handle(IncomingEvent("telegram", uid, uid, callback_data="rev:remont:2"))
        await engine.handle(IncomingEvent("telegram", uid, uid, text="Замерщик опоздал на час"))
        r_bad = await engine.handle(IncomingEvent("telegram", uid, uid, text="@maria_demo"))
        assert "ПЕРЕХВАТ НЕГАТИВНОГО ОТЗЫВА" in r_bad.messages[1].text

        # 9. QR-отзыв 5 ★ -> кнопки Яндекс Карты / 2ГИС
        r_good = await engine.handle(IncomingEvent("telegram", uid, uid, callback_data="rev:remont:5"))
        urls = [b.url for row in r_good.messages[0].buttons for b in row if b.url]
        assert any("yandex.ru/maps" in u for u in urls)
        assert any("2gis.ru" in u for u in urls)

        # 10. Админка и CSV-экспорт (доступ только админу)
        r_denied = await engine.handle(IncomingEvent("telegram", uid, uid, text="/admin"))
        assert "только владельцу" in r_denied.messages[0].text
        r_adm = await engine.handle(IncomingEvent("telegram", 999000, 999000, text="/admin"))
        assert "Заявок на замер: 1" in r_adm.messages[0].text
        assert "перехвачено" in r_adm.messages[0].text
        r_csv = await engine.handle(IncomingEvent("telegram", 999000, 999000, callback_data="admin:export_csv"))
        assert r_csv.messages[0].document.content.startswith(b"\xef\xbb\xbf")

        # 11. Горячий /reload
        r_rel = await engine.handle(IncomingEvent("telegram", 999000, 999000, text="/reload"))
        assert "перезагружена без рестарта" in r_rel.messages[0].text
    finally:
        await db.close()
