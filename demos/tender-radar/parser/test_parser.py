"""Автотесты для проверки фильтрации, HTTP-сбора, SQLite-дедупликации и экспорта."""

from __future__ import annotations

import csv
import re
import sqlite3
import sys
import tempfile
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from openpyxl import load_workbook

PARSER_DIR = Path(__file__).resolve().parent
if str(PARSER_DIR) not in sys.path:
    sys.path.insert(0, str(PARSER_DIR))

from exporter import EXPORT_HEADERS, export_to_csv, export_to_xlsx  # noqa: E402
from filters import TenderItem, filter_tenders, parse_budget  # noqa: E402
from main import fetch_html_from_url, load_html_from_file, parse_feed_html, run_pipeline  # noqa: E402
from storage import TenderStorage  # noqa: E402


class _QuietHandler(SimpleHTTPRequestHandler):
    """HTTP-обработчик без вывода логов запросов в консоль тестов."""

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return


class TenderParserTestCase(unittest.TestCase):
    """Набор модульных и интеграционных тестов Tender Radar."""

    def test_parse_budget_formats(self) -> None:
        self.assertEqual(parse_budget("6 450 000,00 руб."), 6450000.0)
        self.assertEqual(parse_budget("2\xa0180\xa0000,50 ₽"), 2180000.5)
        self.assertEqual(parse_budget("480000 RUB"), 480000.0)
        self.assertEqual(parse_budget(""), 0.0)

    def test_parse_sample_feed_html(self) -> None:
        html = load_html_from_file(PARSER_DIR / "sample_feed.html")
        items = parse_feed_html(html)
        self.assertEqual(len(items), 14)
        self.assertEqual(items[0].tender_id, "0373100041226000184")
        self.assertEqual(items[0].law_type, "44-ФЗ")
        self.assertEqual(items[0].budget, 6450000.0)
        self.assertIn("серверы", items[0].tags)

    def test_http_fetching_via_requests(self) -> None:
        handler = partial(_QuietHandler, directory=str(PARSER_DIR))
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            url = f"http://127.0.0.1:{port}/sample_feed.html"
            html = fetch_html_from_url(url)
            items = parse_feed_html(html, base_url=url)
            self.assertEqual(len(items), 14)
            self.assertTrue(items[0].source_url.startswith(f"http://127.0.0.1:{port}/tenders/"))
        finally:
            server.shutdown()
            server.server_close()

    def test_filtering_keywords_stopwords_and_budget(self) -> None:
        html = load_html_from_file(PARSER_DIR / "sample_feed.html")
        items = parse_feed_html(html)

        passed, stats = filter_tenders(
            items=items,
            keywords="сервер,скс,арм,разработка,субд,коммутатор,схд,безопасн,оборудован,систем",
            stopwords="ремонт кровли,клининг,охрана",
            min_budget=300_000.0,
        )

        # Из 14 карточек: 3 отсечены стоп-словами (в т.ч. ремонт кровли с ключевым словом «система»),
        # 2 отсечены бюджетом (< 300 000), 9 прошли (из них 8 уникальных + 1 дубль в ленте)
        self.assertEqual(stats["dropped_stopwords"], 3)
        self.assertEqual(stats["dropped_budget"], 2)
        self.assertEqual(stats["passed"], 9)

        passed_ids = {item.tender_id for item in passed}
        self.assertNotIn("0373100099926000011", passed_ids)  # ремонт кровли
        self.assertNotIn("FAB-2026-310998", passed_ids)       # клининг
        self.assertNotIn("32614110042", passed_ids)          # охрана
        self.assertNotIn("0148200005426001155", passed_ids)  # 95 000 руб.
        self.assertNotIn("B2B-2026-901510", passed_ids)      # 180 000 руб.

    def test_sqlite_unique_index_and_deduplication(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_path = Path(tmp_dir)
            db_path = tmp_path / "test_tenders.db"
            csv_path = tmp_path / "test_tenders.csv"
            xlsx_path = tmp_path / "test_tenders.xlsx"

            first_run = run_pipeline(
                source_path=PARSER_DIR / "sample_feed.html",
                db_path=db_path,
                csv_path=csv_path,
                xlsx_path=xlsx_path,
            )
            # 9 прошедших фильтр, но 1 из них — дубль прямо в HTML-ленте
            self.assertEqual(first_run["save_stats"]["inserted"], 8)
            self.assertEqual(first_run["save_stats"]["skipped_duplicates"], 1)
            self.assertEqual(first_run["total_in_db"], 8)

            # Повторный прогон не должен добавлять дубликаты
            second_run = run_pipeline(
                source_path=PARSER_DIR / "sample_feed.html",
                db_path=db_path,
                csv_path=csv_path,
                xlsx_path=xlsx_path,
            )
            self.assertEqual(second_run["save_stats"]["inserted"], 0)
            self.assertEqual(second_run["save_stats"]["skipped_duplicates"], 9)
            self.assertEqual(second_run["total_in_db"], 8)

            # Проверяем наличие уникального индекса в схеме SQLite
            conn = sqlite3.connect(db_path)
            try:
                idx = conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='index' AND name='idx_tenders_tender_id'"
                ).fetchone()
                self.assertIsNotNone(idx)
            finally:
                conn.close()

    def test_csv_and_xlsx_export_cyrillic_and_autowidth(self) -> None:
        sample = [
            TenderItem(
                tender_id="TEST-001",
                title="Поставка серверного узла и сетевых модулей",
                customer="ООО «Тестовый заказчик»",
                law_type="223-ФЗ",
                region="г. Москва",
                budget=1250000.5,
                deadline="28.12.2026",
                tags=["сервер", "сети"],
                source_url="/tenders/TEST-001",
                matched_keywords=["сервер"],
            )
        ]

        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_path = Path(tmp_dir)
            csv_path = export_to_csv(sample, tmp_path / "out.csv")
            xlsx_path = export_to_xlsx(sample, tmp_path / "out.xlsx")

            raw_bytes = csv_path.read_bytes()
            self.assertTrue(raw_bytes.startswith(b"\xef\xbb\xbf"), "CSV должен начинаться с UTF-8 BOM")

            with csv_path.open("r", encoding="utf-8-sig", newline="") as fh:
                rows = list(csv.reader(fh, delimiter=";"))
            self.assertEqual(rows[0], EXPORT_HEADERS)
            self.assertEqual(rows[1][0], "TEST-001")
            self.assertEqual(rows[1][1], "Поставка серверного узла и сетевых модулей")
            self.assertEqual(rows[1][5], "1250000.50")

            wb = load_workbook(xlsx_path)
            ws = wb["Тендеры"]
            self.assertEqual(ws.max_row, 2)
            self.assertEqual(ws.cell(row=1, column=1).value, "Номер извещения")
            self.assertEqual(ws.cell(row=2, column=2).value, "Поставка серверного узла и сетевых модулей")
            self.assertEqual(ws.cell(row=2, column=6).value, 1250000.5)
            self.assertGreaterEqual(ws.column_dimensions["B"].width, 14)

    def test_no_hardcoded_secrets(self) -> None:
        secret_pattern = re.compile(
            r"""(?i)\b(api_key|secret_key|password|passwd|bot_token|access_token)\s*=\s*["'][^"']+["']"""
        )
        for py_file in PARSER_DIR.glob("*.py"):
            content = py_file.read_text(encoding="utf-8")
            self.assertIsNone(
                secret_pattern.search(content),
                f"Обнаружена подозрительная строка секрета в {py_file.name}",
            )


if __name__ == "__main__":
    unittest.main()
