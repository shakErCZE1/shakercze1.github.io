"""Хранилище закупок в SQLite с дедупликацией по уникальному номеру извещения."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

from filters import TenderItem


class TenderStorage:
    """Управляет локальной базой SQLite для сохранения и дедупликации тендеров."""

    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(self.db_path)
        self.conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        """Создаёт таблицу tenders и уникальный индекс по tender_id при их отсутствии."""
        with self.conn:
            self.conn.execute(
                """
                CREATE TABLE IF NOT EXISTS tenders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    tender_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    customer TEXT NOT NULL,
                    law_type TEXT NOT NULL,
                    region TEXT NOT NULL,
                    budget REAL NOT NULL,
                    deadline TEXT NOT NULL,
                    tags TEXT NOT NULL,
                    matched_keywords TEXT NOT NULL,
                    source_url TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            self.conn.execute(
                """
                CREATE UNIQUE INDEX IF NOT EXISTS idx_tenders_tender_id
                ON tenders(tender_id)
                """
            )

    def save_tenders(self, items: Sequence[TenderItem]) -> dict[str, int]:
        """Сохраняет тендеры без создания дублей по индексу tender_id.

        Возвращает счётчики: {"inserted": ..., "skipped_duplicates": ...}.
        """
        inserted = 0
        skipped_duplicates = 0
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

        with self.conn:
            for item in items:
                cursor = self.conn.execute(
                    """
                    INSERT OR IGNORE INTO tenders (
                        tender_id, title, customer, law_type, region,
                        budget, deadline, tags, matched_keywords, source_url, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item.tender_id.strip(),
                        item.title.strip(),
                        item.customer.strip(),
                        item.law_type.strip(),
                        item.region.strip(),
                        float(item.budget),
                        item.deadline.strip(),
                        ", ".join(item.tags),
                        ", ".join(item.matched_keywords),
                        item.source_url.strip(),
                        timestamp,
                    ),
                )
                if cursor.rowcount == 1:
                    inserted += 1
                else:
                    skipped_duplicates += 1

        return {
            "inserted": inserted,
            "skipped_duplicates": skipped_duplicates,
        }

    def fetch_all(self) -> list[dict]:
        """Возвращает все записи из таблицы tenders, отсортированные по убыванию бюджета."""
        rows = self.conn.execute(
            """
            SELECT
                tender_id, title, customer, law_type, region,
                budget, deadline, tags, matched_keywords, source_url, created_at
            FROM tenders
            ORDER BY budget DESC, tender_id ASC
            """
        ).fetchall()
        return [dict(row) for row in rows]

    def count(self) -> int:
        """Возвращает общее количество уникальных записей в базе."""
        row = self.conn.execute("SELECT COUNT(*) AS cnt FROM tenders").fetchone()
        return int(row["cnt"]) if row else 0

    def close(self) -> None:
        """Закрывает подключение к базе SQLite."""
        self.conn.close()

    def __enter__(self) -> TenderStorage:
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self.close()
