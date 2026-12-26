"""Тесты SQLite: пользователи, заявки, статусы, перехват отзывов, лимиты и CSV."""

from __future__ import annotations

from pathlib import Path

import pytest

from storage.db import Database


@pytest.mark.asyncio
async def test_storage_leads_reviews_limits_and_csv(tmp_path: Path):
    db = Database(tmp_path / "test.db")
    await db.connect()
    try:
        # Upsert без дублей
        await db.upsert_user("telegram", 111, "user1", "Анна", "kitchen")
        await db.upsert_user("telegram", 111, "user1_upd", "Анна Петрова", "remont")
        await db.upsert_user("max", 111, "max_u", "Анна MAX", "okna")

        stats = await db.get_admin_stats()
        assert stats["users_total"] == 2

        # Заявка и смена статусов
        lead = await db.create_lead(
            channel="telegram",
            external_user_id=111,
            niche_id="kitchen",
            client_name="Ольга",
            contact="@olga_demo",
            summary="Угловая кухня 3 м",
            estimate_min=140000,
            estimate_max=160000,
        )
        assert lead["status"] == "new"
        updated = await db.update_lead_status(lead["id"], "measure_scheduled")
        assert updated["status"] == "measure_scheduled"

        # Перехват отзывов
        bad = await db.create_review("max", 111, "remont", 2, "Опоздали на замер", "+7 900 000 00 00")
        good = await db.create_review("telegram", 111, "remont", 5, "Отличный потолок")
        assert bad["intercepted"] == 1
        assert good["intercepted"] == 0

        # Учёт расхода ИИ
        await db.record_llm_usage("proxyapi", "gemini-3.5-flash-lite", 500, 120, 0.085)
        await db.record_llm_usage("proxyapi", "gemini-3.5-flash-lite", 400, 90, 0.065)
        assert pytest.approx(await db.get_daily_llm_spend_rub(), rel=1e-4) == 0.15

        # Анти-флуд
        for i in range(3):
            ok, _ = await db.check_and_record_rate_limit("telegram:999", max_per_30s=3, max_per_hour=10, now_ts=1000.0 + i)
            assert ok is True
        blocked, msg = await db.check_and_record_rate_limit("telegram:999", max_per_30s=3, max_per_hour=10, now_ts=1005.0)
        assert blocked is False
        assert "Слишком много" in msg

        # После истечения 30 сек снова разрешено
        ok_after, _ = await db.check_and_record_rate_limit("telegram:999", max_per_30s=3, max_per_hour=10, now_ts=1040.0)
        assert ok_after is True

        # Экспорт CSV (UTF-8 BOM + кириллица)
        csv_bytes = await db.export_leads_csv_bytes()
        assert csv_bytes.startswith(b"\xef\xbb\xbf")
        decoded = csv_bytes.decode("utf-8-sig")
        assert "Ольга" in decoded
        assert "Назначен замер" in decoded
        assert "140000" in decoded
    finally:
        await db.close()
