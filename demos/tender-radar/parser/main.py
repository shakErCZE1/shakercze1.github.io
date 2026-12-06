"""Основной CLI-сценарий парсера Tender Radar: сбор, фильтрация, SQLite и экспорт."""

from __future__ import annotations

import argparse
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

from exporter import export_to_csv, export_to_xlsx
from filters import TenderItem, filter_tenders, parse_budget
from storage import TenderStorage

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_SOURCE = BASE_DIR / "sample_feed.html"
DEFAULT_OUTPUT_DIR = BASE_DIR / "output"
DEFAULT_KEYWORDS = "сервер,скс,арм,разработка,субд,коммутатор,схд,безопасн,оборудован,систем"
DEFAULT_STOPWORDS = "ремонт кровли,клининг,охрана"


def load_html_from_file(file_path: str | Path) -> str:
    """Читает HTML-разметку из локального файла стенда в кодировке UTF-8."""
    path = Path(file_path)
    if not path.is_file():
        raise FileNotFoundError(f"Файл источника HTML не найден: {path}")
    return path.read_text(encoding="utf-8")


def fetch_html_from_url(url: str, timeout: int = 15) -> str:
    """Загружает HTML-страницу площадки по HTTP/HTTPS с проверкой статуса ответа."""
    session = requests.Session()
    session.headers.update(
        {
            "User-Agent": "TenderRadarBot/1.0 (+portfolio-demo)",
            "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "ru-RU,ru;q=0.9",
        }
    )
    response = session.get(url, timeout=timeout)
    response.raise_for_status()
    if not response.encoding or response.encoding.lower() == "iso-8859-1":
        response.encoding = response.apparent_encoding or "utf-8"
    return response.text


def parse_feed_html(html: str, base_url: str = "local://sample_feed.html") -> list[TenderItem]:
    """Извлекает карточки закупок из HTML-ленты с помощью BeautifulSoup."""
    soup = BeautifulSoup(html, "html.parser")
    cards = soup.select("article.tender-card, .tender-card")
    items: list[TenderItem] = []

    for card in cards:
        id_el = card.select_one(".tender-id")
        tender_id = (id_el.get_text(strip=True) if id_el else "") or str(
            card.get("data-tender-id", "")
        ).strip()
        if not tender_id:
            continue

        title_el = card.select_one(".tender-title")
        customer_el = card.select_one(".tender-customer")
        law_el = card.select_one(".tender-law")
        region_el = card.select_one(".tender-region")
        budget_el = card.select_one(".tender-budget")
        deadline_el = card.select_one(".tender-deadline")
        link_el = card.select_one(".tender-link")

        tags = [tag.get_text(strip=True) for tag in card.select(".tender-tags .tag") if tag.get_text(strip=True)]
        raw_href = str(link_el.get("href", "")).strip() if link_el else ""
        if base_url.startswith(("http://", "https://")) and raw_href:
            source_url = urljoin(base_url, raw_href)
        else:
            source_url = raw_href or f"{base_url}#{tender_id}"

        budget_value = parse_budget(budget_el.get_text(strip=True) if budget_el else "0")

        items.append(
            TenderItem(
                tender_id=tender_id,
                title=title_el.get_text(strip=True) if title_el else "Без названия",
                customer=customer_el.get_text(strip=True) if customer_el else "Не указан",
                law_type=law_el.get_text(strip=True) if law_el else "Не указана",
                region=region_el.get_text(strip=True) if region_el else "Не указан",
                budget=budget_value,
                deadline=deadline_el.get_text(strip=True) if deadline_el else "-",
                tags=tags,
                source_url=source_url,
            )
        )

    return items


def run_pipeline(
    source_path: str | Path = DEFAULT_SOURCE,
    url: str | None = None,
    keywords: str = DEFAULT_KEYWORDS,
    stopwords: str = DEFAULT_STOPWORDS,
    min_budget: float = 300_000.0,
    max_budget: float | None = None,
    law_type: str | None = None,
    region: str | None = None,
    db_path: str | Path = DEFAULT_OUTPUT_DIR / "tenders.db",
    csv_path: str | Path = DEFAULT_OUTPUT_DIR / "tenders.csv",
    xlsx_path: str | Path = DEFAULT_OUTPUT_DIR / "tenders.xlsx",
) -> dict:
    """Запускает полный конвейер: загрузка HTML -> парсинг -> фильтрация -> SQLite -> CSV/XLSX."""
    if url:
        html = fetch_html_from_url(url)
        source_label = url
        base_url = url
    else:
        html = load_html_from_file(source_path)
        source_label = str(Path(source_path).resolve())
        base_url = "local://sample_feed.html"

    parsed_items = parse_feed_html(html, base_url=base_url)
    filtered_items, filter_stats = filter_tenders(
        items=parsed_items,
        keywords=keywords,
        stopwords=stopwords,
        min_budget=min_budget,
        max_budget=max_budget,
        law_type=law_type,
        region=region,
    )

    with TenderStorage(db_path) as storage:
        save_stats = storage.save_tenders(filtered_items)
        all_records = storage.fetch_all()
        total_in_db = storage.count()

    csv_file = export_to_csv(all_records, csv_path)
    xlsx_file = export_to_xlsx(all_records, xlsx_path)

    return {
        "source": source_label,
        "filter_stats": filter_stats,
        "save_stats": save_stats,
        "total_in_db": total_in_db,
        "db_path": str(Path(db_path).resolve()),
        "csv_path": str(csv_file.resolve()),
        "xlsx_path": str(xlsx_file.resolve()),
    }


def build_arg_parser() -> argparse.ArgumentParser:
    """Создаёт парсер аргументов командной строки."""
    parser = argparse.ArgumentParser(
        description="Tender Radar — сбор, фильтрация, дедупликация в SQLite и экспорт закупок."
    )
    parser.add_argument(
        "--source",
        default=str(DEFAULT_SOURCE),
        help="Путь к локальному HTML-файлу с лентой закупок (по умолчанию sample_feed.html).",
    )
    parser.add_argument(
        "--url",
        default=None,
        help="HTTP/HTTPS URL ленты закупок (имеет приоритет над --source).",
    )
    parser.add_argument(
        "--keywords",
        default=DEFAULT_KEYWORDS,
        help="Ключевые слова через запятую для отбора целевых тендеров.",
    )
    parser.add_argument(
        "--stopwords",
        default=DEFAULT_STOPWORDS,
        help="Стоп-слова через запятую для исключения нерелевантных лотов.",
    )
    parser.add_argument(
        "--min-budget",
        type=float,
        default=300_000.0,
        help="Минимальный порог НМЦК в рублях (по умолчанию 300000).",
    )
    parser.add_argument(
        "--max-budget",
        type=float,
        default=None,
        help="Максимальный порог НМЦК в рублях.",
    )
    parser.add_argument("--law", default=None, help="Фильтр по площадке или ФЗ (например, 44-ФЗ).")
    parser.add_argument("--region", default=None, help="Фильтр по региону РФ.")
    parser.add_argument(
        "--output-dir",
        default=str(DEFAULT_OUTPUT_DIR),
        help="Каталог для сохранения SQLite БД и файлов CSV/XLSX.",
    )
    return parser


def main() -> None:
    """Точка входа CLI-скрипта."""
    args = build_arg_parser().parse_args()
    out_dir = Path(args.output_dir)

    report = run_pipeline(
        source_path=args.source,
        url=args.url,
        keywords=args.keywords,
        stopwords=args.stopwords,
        min_budget=args.min_budget,
        max_budget=args.max_budget,
        law_type=args.law,
        region=args.region,
        db_path=out_dir / "tenders.db",
        csv_path=out_dir / "tenders.csv",
        xlsx_path=out_dir / "tenders.xlsx",
    )

    fs = report["filter_stats"]
    ss = report["save_stats"]
    print("=== Отчёт Tender Radar ===")
    print(f"Источник: {report['source']}")
    print(f"Извлечено карточек: {fs['total_parsed']}")
    print(
        f"Прошло фильтрацию: {fs['passed']} "
        f"(стоп-слова: {fs['dropped_stopwords']}, бюджет: {fs['dropped_budget']}, "
        f"нет ключей: {fs['dropped_keywords']}, прочее: {fs['dropped_other']})"
    )
    print(
        f"SQLite: добавлено новых = {ss['inserted']}, "
        f"пропущено дублей = {ss['skipped_duplicates']}, "
        f"всего в базе = {report['total_in_db']}"
    )
    print(f"БД SQLite: {report['db_path']}")
    print(f"Файл CSV:  {report['csv_path']}")
    print(f"Файл XLSX: {report['xlsx_path']}")


if __name__ == "__main__":
    main()
