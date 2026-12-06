"""Асинхронная работа с SQLite для хранения лидов, ответов квиза и триггера автодожима."""

from datetime import datetime, timezone
from pathlib import Path
import time
import aiosqlite


def _utc_iso(ts: float) -> str:
    """Форматирует timestamp в строку ISO 8601 (UTC)."""
    return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()


async def init_db(db_path: str | Path) -> None:
    """Создаёт таблицу leads, если она ещё не существует."""
    path = Path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    async with aiosqlite.connect(path) as db:
        await db.execute(
            """
            CREATE TABLE IF NOT EXISTS leads (
                user_id INTEGER PRIMARY KEY,
                username TEXT NOT NULL DEFAULT '',
                full_name TEXT NOT NULL DEFAULT '',
                branch TEXT,
                quiz_q1 TEXT,
                quiz_q2 TEXT,
                quiz_q3 TEXT,
                status TEXT NOT NULL DEFAULT 'in_progress',
                contact_name TEXT,
                contact_info TEXT,
                followup_sent INTEGER NOT NULL DEFAULT 0,
                followup_cancelled INTEGER NOT NULL DEFAULT 0,
                last_action_ts REAL NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        await db.commit()


async def upsert_user(
    db_path: str | Path,
    user_id: int,
    username: str = "",
    full_name: str = "",
    now_ts: float | None = None,
) -> None:
    """Регистрирует пользователя или сбрасывает его проход воронки при повторном /start без дублей."""
    ts = time.time() if now_ts is None else float(now_ts)
    iso = _utc_iso(ts)
    async with aiosqlite.connect(db_path) as db:
        await db.execute(
            """
            INSERT INTO leads (
                user_id, username, full_name, branch,
                quiz_q1, quiz_q2, quiz_q3, status,
                contact_name, contact_info,
                followup_sent, followup_cancelled,
                last_action_ts, updated_at
            )
            VALUES (?, ?, ?, NULL, NULL, NULL, NULL, 'in_progress', NULL, NULL, 0, 0, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                username = excluded.username,
                full_name = excluded.full_name,
                branch = NULL,
                quiz_q1 = NULL,
                quiz_q2 = NULL,
                quiz_q3 = NULL,
                status = 'in_progress',
                contact_name = NULL,
                contact_info = NULL,
                followup_sent = 0,
                followup_cancelled = 0,
                last_action_ts = excluded.last_action_ts,
                updated_at = excluded.updated_at
            """,
            (user_id, username or "", full_name or "", ts, iso),
        )
        await db.commit()


async def set_branch(
    db_path: str | Path,
    user_id: int,
    branch: str,
    now_ts: float | None = None,
) -> None:
    """Сохраняет выбранную ветку воронки ('launch' или 'scale')."""
    if branch not in ("launch", "scale"):
        raise ValueError(f"Недопустимая ветка воронки: {branch}")
    ts = time.time() if now_ts is None else float(now_ts)
    iso = _utc_iso(ts)
    async with aiosqlite.connect(db_path) as db:
        await db.execute(
            """
            UPDATE leads
            SET branch = ?,
                status = CASE WHEN status = 'lead_submitted' THEN 'lead_submitted' ELSE 'in_progress' END,
                last_action_ts = ?,
                updated_at = ?
            WHERE user_id = ?
            """,
            (branch, ts, iso, user_id),
        )
        await db.commit()


async def save_quiz_answer(
    db_path: str | Path,
    user_id: int,
    step_num: int,
    answer: str,
    now_ts: float | None = None,
) -> None:
    """Сохраняет ответ на вопрос квиза (шаги 1, 2 или 3) и обновляет время действия."""
    if step_num not in (1, 2, 3):
        raise ValueError(f"Номер шага квиза должен быть 1, 2 или 3, получено: {step_num}")
    column = f"quiz_q{step_num}"
    ts = time.time() if now_ts is None else float(now_ts)
    iso = _utc_iso(ts)
    async with aiosqlite.connect(db_path) as db:
        await db.execute(
            f"""
            UPDATE leads
            SET {column} = ?, last_action_ts = ?, updated_at = ?
            WHERE user_id = ?
            """,
            (answer, ts, iso, user_id),
        )
        await db.commit()


async def mark_pdf_received(
    db_path: str | Path,
    user_id: int,
    now_ts: float | None = None,
) -> None:
    """Фиксирует выдачу PDF-гайда пользователю, не затирая статус оформленной заявки."""
    ts = time.time() if now_ts is None else float(now_ts)
    iso = _utc_iso(ts)
    async with aiosqlite.connect(db_path) as db:
        await db.execute(
            """
            UPDATE leads
            SET status = CASE WHEN status = 'lead_submitted' THEN 'lead_submitted' ELSE 'pdf_received' END,
                last_action_ts = ?,
                updated_at = ?
            WHERE user_id = ?
            """,
            (ts, iso, user_id),
        )
        await db.commit()


async def save_application(
    db_path: str | Path,
    user_id: int,
    contact_name: str,
    contact_info: str,
    now_ts: float | None = None,
) -> bool:
    """Сохраняет заявку и отменяет автодожим только если он ещё не был отправлен.

    Возвращает True, если отложенный дожим был отменён, и False, если он уже ушёл ранее.
    """
    ts = time.time() if now_ts is None else float(now_ts)
    iso = _utc_iso(ts)
    async with aiosqlite.connect(db_path) as db:
        async with db.execute(
            "SELECT followup_sent FROM leads WHERE user_id = ?",
            (user_id,),
        ) as cursor:
            row = await cursor.fetchone()
        followup_already_sent = bool(row and row[0])
        followup_cancelled_val = 0 if followup_already_sent else 1

        await db.execute(
            """
            UPDATE leads
            SET status = 'lead_submitted',
                contact_name = ?,
                contact_info = ?,
                followup_cancelled = ?,
                last_action_ts = ?,
                updated_at = ?
            WHERE user_id = ?
            """,
            (
                contact_name.strip(),
                contact_info.strip(),
                followup_cancelled_val,
                ts,
                iso,
                user_id,
            ),
        )
        await db.commit()
    return not followup_already_sent


async def get_lead(db_path: str | Path, user_id: int) -> dict | None:
    """Возвращает словарь с данными лида или None, если пользователь не найден."""
    async with aiosqlite.connect(db_path) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM leads WHERE user_id = ?", (user_id,)) as cursor:
            row = await cursor.fetchone()
            return dict(row) if row else None


async def get_due_followups(
    db_path: str | Path,
    now_ts: float | None = None,
    delay_seconds: int = 86400,
) -> list[dict]:
    """Возвращает пользователей, которым пора отправить 24-часовой дожим."""
    ts = time.time() if now_ts is None else float(now_ts)
    async with aiosqlite.connect(db_path) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            """
            SELECT * FROM leads
            WHERE status IN ('in_progress', 'pdf_received')
              AND followup_sent = 0
              AND followup_cancelled = 0
              AND (? - last_action_ts) >= ?
            ORDER BY last_action_ts ASC
            """,
            (ts, delay_seconds),
        ) as cursor:
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]


async def mark_followup_sent(
    db_path: str | Path,
    user_id: int,
    now_ts: float | None = None,
) -> None:
    """Отмечает, что автодожим был отправлен пользователю."""
    ts = time.time() if now_ts is None else float(now_ts)
    iso = _utc_iso(ts)
    async with aiosqlite.connect(db_path) as db:
        await db.execute(
            """
            UPDATE leads
            SET followup_sent = 1,
                status = CASE WHEN status = 'lead_submitted' THEN 'lead_submitted' ELSE 'followup_sent' END,
                last_action_ts = ?,
                updated_at = ?
            WHERE user_id = ?
            """,
            (ts, iso, user_id),
        )
        await db.commit()
