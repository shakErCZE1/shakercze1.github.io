"""Асинхронное хранилище SQLite: пользователи, диалоги, заявки, отзывы, расход ИИ, анти-флуд."""

from __future__ import annotations

import csv
import io
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import aiosqlite

LEAD_STATUS_LABELS = {
    "new": "Новая",
    "in_progress": "В работе",
    "measure_scheduled": "Назначен замер",
    "closed": "Закрыта",
}

VALID_LEAD_STATUSES = set(LEAD_STATUS_LABELS.keys())


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _utc_day() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


class Database:
    """Обёртка над aiosqlite с безопасной инициализацией и экспортом CSV."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self._conn: aiosqlite.Connection | None = None

    async def connect(self) -> None:
        """Открывает соединение и создаёт таблицы при первом запуске."""
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = await aiosqlite.connect(str(self.db_path))
        self._conn.row_factory = aiosqlite.Row
        await self._conn.execute("PRAGMA journal_mode=WAL;")
        await self._conn.execute("PRAGMA foreign_keys=ON;")
        await self._migrate()

    async def close(self) -> None:
        """Закрывает соединение с SQLite."""
        if self._conn is not None:
            await self._conn.close()
            self._conn = None

    @property
    def conn(self) -> aiosqlite.Connection:
        if self._conn is None:
            raise RuntimeError("База данных не инициализирована. Вызовите await db.connect().")
        return self._conn

    async def _migrate(self) -> None:
        await self.conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                channel TEXT NOT NULL,
                external_user_id INTEGER NOT NULL,
                username TEXT DEFAULT '',
                full_name TEXT DEFAULT '',
                current_niche TEXT DEFAULT 'kitchen',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                UNIQUE(channel, external_user_id)
            );

            CREATE TABLE IF NOT EXISTS dialog_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                channel TEXT NOT NULL,
                external_user_id INTEGER NOT NULL,
                niche_id TEXT NOT NULL,
                role TEXT NOT NULL,
                text TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_dialog_user
                ON dialog_messages(channel, external_user_id, id DESC);

            CREATE TABLE IF NOT EXISTS leads (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                channel TEXT NOT NULL,
                external_user_id INTEGER NOT NULL,
                niche_id TEXT NOT NULL,
                client_name TEXT NOT NULL,
                contact TEXT NOT NULL,
                summary TEXT NOT NULL,
                estimate_min INTEGER DEFAULT 0,
                estimate_max INTEGER DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'new',
                source_type TEXT NOT NULL DEFAULT 'lead',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                channel TEXT NOT NULL,
                external_user_id INTEGER NOT NULL,
                niche_id TEXT NOT NULL,
                rating INTEGER NOT NULL,
                comment TEXT DEFAULT '',
                contact TEXT DEFAULT '',
                intercepted INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'logged',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS llm_usage (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                day_utc TEXT NOT NULL,
                provider TEXT NOT NULL,
                model TEXT NOT NULL,
                prompt_tokens INTEGER DEFAULT 0,
                completion_tokens INTEGER DEFAULT 0,
                cost_rub REAL DEFAULT 0.0,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_llm_day ON llm_usage(day_utc);

            CREATE TABLE IF NOT EXISTS rate_limits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                key TEXT NOT NULL,
                created_ts REAL NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_rate_key_ts ON rate_limits(key, created_ts);
            """
        )
        await self.conn.commit()

    async def upsert_user(
        self,
        channel: str,
        external_user_id: int,
        username: str = "",
        full_name: str = "",
        current_niche: str | None = None,
    ) -> dict[str, Any]:
        """Создаёт или обновляет запись пользователя без дублей."""
        now = _utc_now_iso()
        cur = await self.conn.execute(
            "SELECT * FROM users WHERE channel = ? AND external_user_id = ?",
            (channel, int(external_user_id)),
        )
        row = await cur.fetchone()
        if row is None:
            niche = current_niche or "kitchen"
            await self.conn.execute(
                """
                INSERT INTO users (channel, external_user_id, username, full_name, current_niche, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (channel, int(external_user_id), username or "", full_name or "", niche, now, now),
            )
        else:
            niche = current_niche if current_niche is not None else row["current_niche"]
            await self.conn.execute(
                """
                UPDATE users
                SET username = ?, full_name = ?, current_niche = ?, updated_at = ?
                WHERE channel = ? AND external_user_id = ?
                """,
                (
                    username or row["username"],
                    full_name or row["full_name"],
                    niche,
                    now,
                    channel,
                    int(external_user_id),
                ),
            )
        await self.conn.commit()
        cur = await self.conn.execute(
            "SELECT * FROM users WHERE channel = ? AND external_user_id = ?",
            (channel, int(external_user_id)),
        )
        return dict(await cur.fetchone())

    async def set_user_niche(self, channel: str, external_user_id: int, niche_id: str) -> None:
        """Обновляет текущую выбранную нишу пользователя."""
        await self.upsert_user(channel, external_user_id, current_niche=niche_id)

    async def add_message(
        self,
        channel: str,
        external_user_id: int,
        niche_id: str,
        role: str,
        text: str,
    ) -> None:
        """Записывает реплику в журнал диалога."""
        await self.conn.execute(
            """
            INSERT INTO dialog_messages (channel, external_user_id, niche_id, role, text, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (channel, int(external_user_id), niche_id, role, text[:4000], _utc_now_iso()),
        )
        await self.conn.commit()

    async def get_recent_messages(
        self,
        channel: str,
        external_user_id: int,
        niche_id: str,
        limit: int = 8,
    ) -> list[dict[str, Any]]:
        """Возвращает последние сообщения пользователя в рамках текущей ниши."""
        cur = await self.conn.execute(
            """
            SELECT role, text, created_at FROM dialog_messages
            WHERE channel = ? AND external_user_id = ? AND niche_id = ?
            ORDER BY id DESC LIMIT ?
            """,
            (channel, int(external_user_id), niche_id, limit),
        )
        rows = [dict(r) for r in await cur.fetchall()]
        rows.reverse()
        return rows

    async def create_lead(
        self,
        channel: str,
        external_user_id: int,
        niche_id: str,
        client_name: str,
        contact: str,
        summary: str,
        estimate_min: int = 0,
        estimate_max: int = 0,
        source_type: str = "lead",
    ) -> dict[str, Any]:
        """Сохраняет заявку или эскалацию в SQLite и возвращает созданную запись."""
        now = _utc_now_iso()
        cur = await self.conn.execute(
            """
            INSERT INTO leads (
                channel, external_user_id, niche_id, client_name, contact, summary,
                estimate_min, estimate_max, status, source_type, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?)
            """,
            (
                channel,
                int(external_user_id),
                niche_id,
                client_name.strip()[:120],
                contact.strip()[:160],
                summary.strip()[:1500],
                int(estimate_min),
                int(estimate_max),
                source_type,
                now,
                now,
            ),
        )
        await self.conn.commit()
        return await self.get_lead(cur.lastrowid)

    async def get_lead(self, lead_id: int) -> dict[str, Any] | None:
        """Возвращает заявку по ID."""
        cur = await self.conn.execute("SELECT * FROM leads WHERE id = ?", (int(lead_id),))
        row = await cur.fetchone()
        return dict(row) if row else None

    async def update_lead_status(self, lead_id: int, status: str) -> dict[str, Any] | None:
        """Меняет статус заявки и возвращает обновлённую запись."""
        if status not in VALID_LEAD_STATUSES:
            raise ValueError(f"Недопустимый статус заявки: {status}")
        await self.conn.execute(
            "UPDATE leads SET status = ?, updated_at = ? WHERE id = ?",
            (status, _utc_now_iso(), int(lead_id)),
        )
        await self.conn.commit()
        return await self.get_lead(lead_id)

    async def list_recent_leads(self, limit: int = 10) -> list[dict[str, Any]]:
        """Возвращает последние заявки (от новых к старым)."""
        cur = await self.conn.execute(
            "SELECT * FROM leads ORDER BY id DESC LIMIT ?",
            (int(limit),),
        )
        return [dict(r) for r in await cur.fetchall()]

    async def create_review(
        self,
        channel: str,
        external_user_id: int,
        niche_id: str,
        rating: int,
        comment: str = "",
        contact: str = "",
    ) -> dict[str, Any]:
        """Сохраняет оценку QR-отзыва (1-3 помечается intercepted=1)."""
        rating_clamped = max(1, min(5, int(rating)))
        intercepted = 1 if rating_clamped <= 3 else 0
        status = "intercepted" if intercepted else "redirected_to_maps"
        cur = await self.conn.execute(
            """
            INSERT INTO reviews (
                channel, external_user_id, niche_id, rating, comment, contact,
                intercepted, status, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                channel,
                int(external_user_id),
                niche_id,
                rating_clamped,
                comment.strip()[:1200],
                contact.strip()[:160],
                intercepted,
                status,
                _utc_now_iso(),
            ),
        )
        await self.conn.commit()
        row_cur = await self.conn.execute("SELECT * FROM reviews WHERE id = ?", (cur.lastrowid,))
        return dict(await row_cur.fetchone())

    async def record_llm_usage(
        self,
        provider: str,
        model: str,
        prompt_tokens: int = 0,
        completion_tokens: int = 0,
        cost_rub: float = 0.0,
    ) -> None:
        """Фиксирует вызов и стоимость нейросети за текущие сутки UTC."""
        await self.conn.execute(
            """
            INSERT INTO llm_usage (day_utc, provider, model, prompt_tokens, completion_tokens, cost_rub, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                _utc_day(),
                provider,
                model,
                max(0, int(prompt_tokens)),
                max(0, int(completion_tokens)),
                max(0.0, float(cost_rub)),
                _utc_now_iso(),
            ),
        )
        await self.conn.commit()

    async def get_daily_llm_spend_rub(self, day_utc: str | None = None) -> float:
        """Возвращает суммарный расход ИИ в рублях за указанный день UTC."""
        day = day_utc or _utc_day()
        cur = await self.conn.execute(
            "SELECT COALESCE(SUM(cost_rub), 0.0) AS total FROM llm_usage WHERE day_utc = ?",
            (day,),
        )
        row = await cur.fetchone()
        return float(row["total"] if row else 0.0)

    async def check_and_record_rate_limit(
        self,
        key: str,
        max_per_30s: int = 8,
        max_per_hour: int = 60,
        now_ts: float | None = None,
    ) -> tuple[bool, str]:
        """Проверяет анти-флуд (скользящее окно 30 с и 1 ч) и записывает событие."""
        ts = now_ts if now_ts is not None else time.time()
        await self.conn.execute("DELETE FROM rate_limits WHERE created_ts < ?", (ts - 3600.0,))

        cur30 = await self.conn.execute(
            "SELECT COUNT(*) AS cnt FROM rate_limits WHERE key = ? AND created_ts >= ?",
            (key, ts - 30.0),
        )
        cnt30 = int((await cur30.fetchone())["cnt"])
        if cnt30 >= max_per_30s:
            await self.conn.commit()
            return False, "Слишком много сообщений подряд. Подождите 15–20 секунд и напишите снова."

        cur_h = await self.conn.execute(
            "SELECT COUNT(*) AS cnt FROM rate_limits WHERE key = ? AND created_ts >= ?",
            (key, ts - 3600.0),
        )
        cnt_h = int((await cur_h.fetchone())["cnt"])
        if cnt_h >= max_per_hour:
            await self.conn.commit()
            return False, "Достигнут часовой лимит сообщений в демо. Попробуйте чуть позже или оставьте заявку."

        await self.conn.execute(
            "INSERT INTO rate_limits (key, created_ts) VALUES (?, ?)",
            (key, ts),
        )
        await self.conn.commit()
        return True, ""

    async def get_admin_stats(self) -> dict[str, Any]:
        """Собирает сводку для команды /admin."""
        async def _count(sql: str, params: tuple = ()) -> int:
            cur = await self.conn.execute(sql, params)
            return int((await cur.fetchone())[0])

        users_total = await _count("SELECT COUNT(*) FROM users")
        leads_total = await _count("SELECT COUNT(*) FROM leads WHERE source_type = 'lead'")
        escalations_total = await _count("SELECT COUNT(*) FROM leads WHERE source_type = 'escalation'")
        reviews_intercepted = await _count("SELECT COUNT(*) FROM reviews WHERE intercepted = 1")
        reviews_positive = await _count("SELECT COUNT(*) FROM reviews WHERE intercepted = 0")
        llm_calls_today = await _count("SELECT COUNT(*) FROM llm_usage WHERE day_utc = ?", (_utc_day(),))
        llm_spend_today = await self.get_daily_llm_spend_rub()

        return {
            "users_total": users_total,
            "leads_total": leads_total,
            "escalations_total": escalations_total,
            "reviews_intercepted": reviews_intercepted,
            "reviews_positive": reviews_positive,
            "llm_calls_today": llm_calls_today,
            "llm_spend_today_rub": round(llm_spend_today, 4),
        }

    async def export_leads_csv_bytes(self) -> bytes:
        """Выгружает все заявки в CSV (UTF-8 BOM, `;`) для открытия в Excel."""
        cur = await self.conn.execute("SELECT * FROM leads ORDER BY id DESC")
        rows = await cur.fetchall()
        buf = io.StringIO()
        writer = csv.writer(buf, delimiter=";")
        writer.writerow(
            [
                "ID",
                "Дата (UTC)",
                "Канал",
                "Ниша",
                "Тип",
                "Статус",
                "Имя клиента",
                "Контакт",
                "Расчёт от (₽)",
                "Расчёт до (₽)",
                "Комментарий",
            ]
        )
        for r in rows:
            writer.writerow(
                [
                    r["id"],
                    r["created_at"],
                    r["channel"],
                    r["niche_id"],
                    "Эскалация" if r["source_type"] == "escalation" else "Заявка",
                    LEAD_STATUS_LABELS.get(r["status"], r["status"]),
                    r["client_name"],
                    r["contact"],
                    r["estimate_min"],
                    r["estimate_max"],
                    r["summary"].replace("\n", " | "),
                ]
            )
        return ("\ufeff" + buf.getvalue()).encode("utf-8")
