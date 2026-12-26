"""Загрузчик прайса, FAQ и формул из YAML, CSV, XLSX и публичных Google Таблиц."""

from __future__ import annotations

import csv
import io
import logging
import re
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import httpx
import yaml
from openpyxl import load_workbook

from knowledge.models import CalcConfig, CalcOption, FaqItem, NicheConfig, PriceItem
from knowledge.validator import KnowledgeValidationError, validate_niche

logger = logging.getLogger(__name__)

NICHE_ORDER = ("kitchen", "remont", "okna", "auto")


def normalize_google_sheet_csv_url(url: str) -> str:
    """Превращает обычную ссылку Google Таблицы в прямой URL экспорта CSV."""
    raw = (url or "").strip()
    if not raw:
        return ""
    if "export?format=csv" in raw or "output=csv" in raw:
        return raw
    parsed = urlparse(raw)
    if "docs.google.com" in parsed.netloc and "/spreadsheets/d/" in parsed.path:
        match = re.search(r"/spreadsheets/d/([a-zA-Z0-9_-]+)", parsed.path)
        if match:
            sheet_id = match.group(1)
            gid = "0"
            qs = parse_qs(parsed.query)
            if qs.get("gid"):
                gid = qs["gid"][0]
            elif parsed.fragment and "gid=" in parsed.fragment:
                frag_match = re.search(r"gid=(\d+)", parsed.fragment)
                if frag_match:
                    gid = frag_match.group(1)
            return f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=csv&gid={gid}"
    return raw


def _to_float(val: Any, default: float = 0.0) -> float:
    """Безопасно преобразует строку (с пробелами/запятой) в число."""
    if val is None:
        return default
    if isinstance(val, (int, float)):
        return float(val)
    text = str(val).strip().replace("\xa0", "").replace(" ", "").replace(",", ".")
    if not text:
        return default
    return float(text)


def _to_int(val: Any, default: int = 0) -> int:
    """Безопасно преобразует значение в целое число."""
    return int(round(_to_float(val, float(default))))


def load_niche_from_yaml(path: Path) -> NicheConfig:
    """Загружает профиль ниши из YAML-файла и валидирует его."""
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise KnowledgeValidationError(f"Файл {path.name} должен содержать YAML-объект.")

    prices = [
        PriceItem(
            code=str(item.get("code") or f"P-{idx:02d}").strip(),
            category=str(item.get("category") or "Услуги").strip(),
            name=str(item.get("name") or "").strip(),
            unit=str(item.get("unit") or "усл.").strip(),
            price_from=_to_float(item.get("price_from")),
            price_to=_to_float(item.get("price_to"), _to_float(item.get("price_from"))),
            notes=str(item.get("notes") or "").strip(),
        )
        for idx, item in enumerate(raw.get("prices") or [], start=1)
    ]

    faq = [
        FaqItem(
            question=str(item.get("question") or "").strip(),
            answer=str(item.get("answer") or "").strip(),
            keywords=[str(k).strip().lower() for k in (item.get("keywords") or []) if str(k).strip()],
        )
        for item in (raw.get("faq") or [])
    ]

    raw_calc = raw.get("calc") or {}

    def _opts(key: str) -> list[CalcOption]:
        return [
            CalcOption(
                key=str(o.get("key") or "").strip(),
                label=str(o.get("label") or "").strip(),
                value=_to_float(o.get("value")),
                mode=str(o.get("mode") or "coeff").strip(),
            )
            for o in (raw_calc.get(key) or [])
        ]

    calc = CalcConfig(
        unit_label=str(raw_calc.get("unit_label") or "Объём").strip(),
        unit_short=str(raw_calc.get("unit_short") or "ед.").strip(),
        unit_min=_to_float(raw_calc.get("unit_min"), 1.0),
        unit_max=_to_float(raw_calc.get("unit_max"), 10.0),
        unit_default=_to_float(raw_calc.get("unit_default"), 1.0),
        unit_presets=[_to_float(v) for v in (raw_calc.get("unit_presets") or [1.0])],
        step1_title=str(raw_calc.get("step1_title") or "Шаг 1").strip(),
        step1_key=str(raw_calc.get("step1_key") or "step1").strip(),
        step1_options=_opts("step1_options"),
        step2_title=str(raw_calc.get("step2_title") or "Шаг 2").strip(),
        step2_key=str(raw_calc.get("step2_key") or "step2").strip(),
        step2_options=_opts("step2_options"),
        step3_title=str(raw_calc.get("step3_title") or "Шаг 3").strip(),
        step3_key=str(raw_calc.get("step3_key") or "step3").strip(),
        step3_options=_opts("step3_options"),
        spread_low=_to_float(raw_calc.get("spread_low"), 0.07),
        spread_high=_to_float(raw_calc.get("spread_high"), 0.09),
        round_step=_to_int(raw_calc.get("round_step"), 500),
        delivery_note=str(raw_calc.get("delivery_note") or "").strip(),
    )

    niche = NicheConfig(
        niche_id=str(raw.get("niche_id") or path.stem).strip().lower(),
        title=str(raw.get("title") or "").strip(),
        company_name=str(raw.get("company_name") or "").strip(),
        city=str(raw.get("city") or "").strip(),
        address=str(raw.get("address") or "").strip(),
        hours=str(raw.get("hours") or "").strip(),
        demo_phone=str(raw.get("demo_phone") or "").strip(),
        warranty=str(raw.get("warranty") or "").strip(),
        lead_time=str(raw.get("lead_time") or "").strip(),
        greeting=str(raw.get("greeting") or "").strip(),
        measure_cta=str(raw.get("measure_cta") or "").strip(),
        yandex_maps_url=str(raw.get("yandex_maps_url") or "").strip(),
        twogis_url=str(raw.get("twogis_url") or "").strip(),
        prices=prices,
        faq=faq,
        calc=calc,
        sample_questions=[str(q).strip() for q in (raw.get("sample_questions") or []) if str(q).strip()],
        forbidden_note=str(
            raw.get("forbidden_note")
            or "Скидки свыше 10% и индивидуальные акции согласовываются только руководителем."
        ).strip(),
    )
    validate_niche(niche)
    return niche


def parse_unified_table_rows(rows: list[dict[str, Any]], fallback_niche_id: str = "custom") -> NicheConfig:
    """Собирает NicheConfig из единой таблицы (разделы: meta, price, faq, calc_meta, calc_opt)."""
    meta: dict[str, str] = {}
    calc_meta: dict[str, str] = {}
    prices: list[PriceItem] = []
    faq: list[FaqItem] = []
    calc_opts: dict[str, list[CalcOption]] = {"step1": [], "step2": [], "step3": []}

    for row in rows:
        section = str(row.get("section") or "").strip().lower()
        if not section or section.startswith("#"):
            continue
        key = str(row.get("key") or "").strip()
        category = str(row.get("category") or "").strip()
        name = str(row.get("name") or "").strip()
        unit = str(row.get("unit") or "").strip()
        price_from = row.get("price_from")
        price_to = row.get("price_to")
        notes = str(row.get("notes") or "").strip()

        if section == "meta":
            meta[key] = notes or name
        elif section == "price":
            p_from = _to_float(price_from)
            p_to = _to_float(price_to, p_from)
            prices.append(
                PriceItem(
                    code=key or f"P-{len(prices) + 1:02d}",
                    category=category or "Услуги",
                    name=name,
                    unit=unit or "усл.",
                    price_from=p_from,
                    price_to=p_to,
                    notes=notes,
                )
            )
        elif section == "faq":
            kws = [k.strip().lower() for k in category.split(",") if k.strip()]
            faq.append(FaqItem(question=name, answer=notes, keywords=kws))
        elif section == "calc_meta":
            calc_meta[key] = notes or name
        elif section == "calc_opt":
            step_bucket = category.lower()
            if step_bucket in calc_opts:
                calc_opts[step_bucket].append(
                    CalcOption(
                        key=key,
                        label=name,
                        value=_to_float(price_from),
                        mode=unit or "coeff",
                    )
                )

    presets_raw = calc_meta.get("unit_presets") or "1"
    unit_presets = [_to_float(p) for p in presets_raw.split(",") if p.strip()]
    sample_raw = meta.get("sample_questions") or ""
    samples = [s.strip() for s in sample_raw.split("|") if s.strip()]

    calc = CalcConfig(
        unit_label=calc_meta.get("unit_label") or "Объём",
        unit_short=calc_meta.get("unit_short") or "ед.",
        unit_min=_to_float(calc_meta.get("unit_min"), 1.0),
        unit_max=_to_float(calc_meta.get("unit_max"), 100.0),
        unit_default=_to_float(calc_meta.get("unit_default"), unit_presets[0] if unit_presets else 1.0),
        unit_presets=unit_presets or [1.0],
        step1_title=calc_meta.get("step1_title") or "Шаг 1",
        step1_key=calc_meta.get("step1_key") or "step1",
        step1_options=calc_opts["step1"],
        step2_title=calc_meta.get("step2_title") or "Шаг 2",
        step2_key=calc_meta.get("step2_key") or "step2",
        step2_options=calc_opts["step2"],
        step3_title=calc_meta.get("step3_title") or "Шаг 3",
        step3_key=calc_meta.get("step3_key") or "step3",
        step3_options=calc_opts["step3"],
        spread_low=_to_float(calc_meta.get("spread_low"), 0.07),
        spread_high=_to_float(calc_meta.get("spread_high"), 0.09),
        round_step=_to_int(calc_meta.get("round_step"), 500),
        delivery_note=calc_meta.get("delivery_note") or "",
    )

    niche = NicheConfig(
        niche_id=(meta.get("niche_id") or fallback_niche_id).strip().lower(),
        title=meta.get("title") or "Услуги",
        company_name=meta.get("company_name") or "",
        city=meta.get("city") or "",
        address=meta.get("address") or "",
        hours=meta.get("hours") or "",
        demo_phone=meta.get("demo_phone") or "",
        warranty=meta.get("warranty") or "",
        lead_time=meta.get("lead_time") or "",
        greeting=meta.get("greeting") or "Здравствуйте! Подскажу по ценам и помогу с расчётом.",
        measure_cta=meta.get("measure_cta") or "Записаться на бесплатный замер.",
        yandex_maps_url=meta.get("yandex_maps_url") or "",
        twogis_url=meta.get("twogis_url") or "",
        forbidden_note=meta.get("forbidden_note")
        or "Скидки свыше 10% согласовываются только руководителем.",
        sample_questions=samples,
        prices=prices,
        faq=faq,
        calc=calc,
    )
    validate_niche(niche)
    return niche


def _detect_csv_delimiter(sample: str) -> str:
    first_line = sample.splitlines()[0] if sample.splitlines() else ""
    return ";" if first_line.count(";") >= first_line.count(",") else ","


def load_niche_from_csv_text(text: str, fallback_niche_id: str = "custom") -> NicheConfig:
    """Читает единую таблицу ниши из текста CSV (поддерживает разделители `;` и `,`)."""
    clean = text.lstrip("\ufeff")
    delimiter = _detect_csv_delimiter(clean)
    reader = csv.DictReader(io.StringIO(clean), delimiter=delimiter)
    rows = [dict(r) for r in reader]
    return parse_unified_table_rows(rows, fallback_niche_id=fallback_niche_id)


def load_niche_from_csv(path: Path) -> NicheConfig:
    """Загружает профиль ниши из локального CSV-файла."""
    return load_niche_from_csv_text(path.read_text(encoding="utf-8-sig"), fallback_niche_id=path.stem)


def load_niche_from_xlsx(path: Path) -> NicheConfig:
    """Загружает профиль ниши из первого листа Excel-файла (.xlsx)."""
    wb = load_workbook(path, data_only=True, read_only=True)
    try:
        ws = wb.active
        iter_rows = ws.iter_rows(values_only=True)
        headers = [str(h or "").strip().lower() for h in next(iter_rows)]
        rows: list[dict[str, Any]] = []
        for values in iter_rows:
            if not any(v is not None and str(v).strip() for v in values):
                continue
            rows.append({headers[i]: (values[i] if i < len(values) else "") for i in range(len(headers))})
    finally:
        wb.close()
    return parse_unified_table_rows(rows, fallback_niche_id=path.stem)


def export_niche_to_csv_text(niche: NicheConfig) -> str:
    """Выгружает NicheConfig в единую CSV-таблицу (UTF-8, разделитель `;`)."""
    buf = io.StringIO()
    fields = ["section", "key", "category", "name", "unit", "price_from", "price_to", "notes"]
    writer = csv.DictWriter(buf, fieldnames=fields, delimiter=";")
    writer.writeheader()

    meta_pairs = [
        ("niche_id", niche.niche_id),
        ("title", niche.title),
        ("company_name", niche.company_name),
        ("city", niche.city),
        ("address", niche.address),
        ("hours", niche.hours),
        ("demo_phone", niche.demo_phone),
        ("warranty", niche.warranty),
        ("lead_time", niche.lead_time),
        ("greeting", niche.greeting),
        ("measure_cta", niche.measure_cta),
        ("yandex_maps_url", niche.yandex_maps_url),
        ("twogis_url", niche.twogis_url),
        ("forbidden_note", niche.forbidden_note),
        ("sample_questions", " | ".join(niche.sample_questions)),
    ]
    for k, v in meta_pairs:
        writer.writerow({"section": "meta", "key": k, "notes": v})

    for item in niche.prices:
        writer.writerow(
            {
                "section": "price",
                "key": item.code,
                "category": item.category,
                "name": item.name,
                "unit": item.unit,
                "price_from": int(item.price_from) if item.price_from.is_integer() else item.price_from,
                "price_to": int(item.price_to) if item.price_to.is_integer() else item.price_to,
                "notes": item.notes,
            }
        )

    for idx, f in enumerate(niche.faq, start=1):
        writer.writerow(
            {
                "section": "faq",
                "key": f"F-{idx:02d}",
                "category": ", ".join(f.keywords),
                "name": f.question,
                "notes": f.answer,
            }
        )

    c = niche.calc
    calc_meta_pairs = [
        ("unit_label", c.unit_label),
        ("unit_short", c.unit_short),
        ("unit_min", c.unit_min),
        ("unit_max", c.unit_max),
        ("unit_default", c.unit_default),
        ("unit_presets", ", ".join(str(x).rstrip("0").rstrip(".") for x in c.unit_presets)),
        ("step1_title", c.step1_title),
        ("step1_key", c.step1_key),
        ("step2_title", c.step2_title),
        ("step2_key", c.step2_key),
        ("step3_title", c.step3_title),
        ("step3_key", c.step3_key),
        ("spread_low", c.spread_low),
        ("spread_high", c.spread_high),
        ("round_step", c.round_step),
        ("delivery_note", c.delivery_note),
    ]
    for k, v in calc_meta_pairs:
        writer.writerow({"section": "calc_meta", "key": k, "notes": str(v)})

    for bucket, opts in (("step1", c.step1_options), ("step2", c.step2_options), ("step3", c.step3_options)):
        for opt in opts:
            writer.writerow(
                {
                    "section": "calc_opt",
                    "key": opt.key,
                    "category": bucket,
                    "name": opt.label,
                    "unit": opt.mode,
                    "price_from": opt.value,
                }
            )
    return "\ufeff" + buf.getvalue()


async def load_niche_from_url(url: str, timeout: float = 15.0) -> NicheConfig:
    """Скачивает и валидирует единую таблицу прайса по прямой ссылке или Google Sheets URL."""
    csv_url = normalize_google_sheet_csv_url(url)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        resp = await client.get(csv_url)
        resp.raise_for_status()
    return load_niche_from_csv_text(resp.text, fallback_niche_id="custom")


class KnowledgeRegistry:
    """Реестр всех ниш с поддержкой горячей перезагрузки без рестарта."""

    def __init__(
        self,
        presets_dir: Path,
        default_niche: str = "kitchen",
        external_source_url: str = "",
    ) -> None:
        self.presets_dir = Path(presets_dir)
        self.default_niche = default_niche
        self.external_source_url = external_source_url.strip()
        self._niches: dict[str, NicheConfig] = {}
        self.load_sync()

    def load_sync(self) -> int:
        """Синхронно загружает локальные YAML/CSV-пресеты (атомарная замена после проверки)."""
        loaded: dict[str, NicheConfig] = {}
        for yaml_file in sorted(self.presets_dir.glob("*.yaml")):
            cfg = load_niche_from_yaml(yaml_file)
            loaded[cfg.niche_id] = cfg

        if not loaded:
            for csv_file in sorted(self.presets_dir.glob("*_table.csv")):
                cfg = load_niche_from_csv(csv_file)
                loaded[cfg.niche_id] = cfg

        if not loaded:
            raise KnowledgeValidationError(f"В каталоге {self.presets_dir} не найдено ни одного пресета ниши.")

        self._niches = loaded
        if self.default_niche not in self._niches:
            self.default_niche = next(iter(self._niches.keys()))
        return len(self._niches)

    async def reload(self) -> dict[str, Any]:
        """Горячая перезагрузка локальных пресетов и (если задана) публичной Google Таблицы."""
        prev = dict(self._niches)
        try:
            count = self.load_sync()
            external_loaded = ""
            if self.external_source_url:
                ext_cfg = await load_niche_from_url(self.external_source_url)
                self._niches[ext_cfg.niche_id] = ext_cfg
                external_loaded = ext_cfg.niche_id
                count = len(self._niches)
            return {
                "ok": True,
                "count": count,
                "niches": self.list_ids(),
                "external_loaded": external_loaded,
            }
        except Exception as exc:
            self._niches = prev
            logger.exception("Ошибка перезагрузки базы знаний, оставлена предыдущая версия")
            return {"ok": False, "error": str(exc), "count": len(prev)}

    def get(self, niche_id: str | None) -> NicheConfig:
        """Возвращает профиль ниши по id или профиль по умолчанию."""
        key = (niche_id or "").strip().lower()
        if key in self._niches:
            return self._niches[key]
        return self._niches[self.default_niche]

    def has(self, niche_id: str | None) -> bool:
        """Проверяет, существует ли указанная ниша."""
        return (niche_id or "").strip().lower() in self._niches

    def list_ids(self) -> list[str]:
        """Возвращает список ниш в фиксированном порядке витрины."""
        ordered = [nid for nid in NICHE_ORDER if nid in self._niches]
        extras = sorted(nid for nid in self._niches if nid not in NICHE_ORDER)
        return ordered + extras

    def all(self) -> list[NicheConfig]:
        """Возвращает все профили ниш в порядке витрины."""
        return [self._niches[nid] for nid in self.list_ids()]

    def build_price_context(self, niche: NicheConfig) -> str:
        """Форматирует компактную базу знаний ниши для промпта ИИ."""
        lines = [
            f"Компания: {niche.company_name} ({niche.title})",
            f"Город: {niche.city}",
            f"Адрес: {niche.address}",
            f"График: {niche.hours}",
            f"Телефон (демо): {niche.demo_phone}",
            f"Сроки: {niche.lead_time}",
            f"Гарантия: {niche.warranty}",
            f"Правило скидок: {niche.forbidden_note}",
            "",
            "ПРАЙС:",
        ]
        for p in niche.prices:
            p_str = (
                f"{int(p.price_from):,} ₽".replace(",", " ")
                if p.price_from == p.price_to
                else f"{int(p.price_from):,}–{int(p.price_to):,} ₽".replace(",", " ")
            )
            lines.append(f"- [{p.code}] {p.name}: {p_str} за {p.unit}. {p.notes}")

        lines.append("")
        lines.append("ЧАСТЫЕ ВОПРОСЫ (FAQ):")
        for f in niche.faq:
            lines.append(f"В: {f.question}\nО: {f.answer}")
        return "\n".join(lines)
