"""Единый диалоговый движок (не зависит от Telegram, MAX или CLI)."""

from __future__ import annotations

import logging
import re
from typing import Any

from calculator.engine import CalculatorEngine, EstimateResult
from config import Settings
from core.guardrails import detect_injection_or_abuse
from core.models import (
    DocumentPayload,
    EngineResponse,
    IncomingEvent,
    InlineButton,
    OutgoingMessage,
)
from core.state import SessionStore, UserSession
from knowledge.loader import KnowledgeRegistry
from knowledge.models import NicheConfig
from llm.router import LLMRouter
from pdf_gen.estimate_pdf import generate_estimate_pdf
from reviews.handler import (
    build_positive_maps_keyboard,
    build_rating_keyboard,
    format_review_alert,
)
from storage.db import LEAD_STATUS_LABELS, Database

logger = logging.getLogger(__name__)


def _clean_contact(raw: str) -> str:
    return re.sub(r"\s+", " ", (raw or "").strip())


def _is_valid_contact(raw: str) -> bool:
    s = _clean_contact(raw)
    if len(s) < 5:
        return False
    digits = re.sub(r"\D", "", s)
    if len(digits) >= 10:
        return True
    if s.startswith("@") and len(s) >= 4:
        return True
    if "@" in s and "." in s:
        return True
    return False


def _format_money(val: int) -> str:
    return f"{int(val):,} ₽".replace(",", " ")


def build_lead_admin_card(lead: dict[str, Any], niche: NicheConfig, is_demo_preview: bool = False) -> OutgoingMessage:
    """Формирует карточку заявки/эскалации для владельца с кнопками статусов."""
    status_label = LEAD_STATUS_LABELS.get(lead["status"], lead["status"])
    kind_title = "ЭСКАЛАЦИЯ ВОПРОСА" if lead["source_type"] == "escalation" else "НОВАЯ ЗАЯВКА НА ЗАМЕР"
    prefix = "[Пример уведомления владельцу в админ-чат]\n\n" if is_demo_preview else ""

    lines = [
        f"{prefix}{kind_title} #{lead['id']}",
        f"Статус: {status_label}",
        f"Компания: {niche.company_name}",
        f"Канал: {lead['channel'].upper()}",
        f"Клиент: {lead['client_name']}",
        f"Контакт: {lead['contact']}",
    ]
    if lead["estimate_max"] > 0:
        lines.append(
            f"Ориентир расчёта: от {_format_money(lead['estimate_min'])} до {_format_money(lead['estimate_max'])}"
        )
    lines.append("")
    lines.append(f"Детали: {lead['summary']}")

    lead_id = int(lead["id"])
    buttons = [
        [
            InlineButton(text="Взять в работу", callback_data=f"lead_st:{lead_id}:in_progress"),
            InlineButton(text="Назначен замер", callback_data=f"lead_st:{lead_id}:measure_scheduled"),
        ],
        [
            InlineButton(text="Закрыта", callback_data=f"lead_st:{lead_id}:closed"),
        ],
    ]
    return OutgoingMessage(text="\n".join(lines), buttons=buttons, is_admin_alert=not is_demo_preview)


class BotEngine:
    """Оркестрирует прайсы, калькулятор, PDF, LLM, заявки, отзывы и админку."""

    def __init__(
        self,
        settings: Settings,
        registry: KnowledgeRegistry,
        db: Database,
        llm_router: LLMRouter,
        calculator: CalculatorEngine | None = None,
    ) -> None:
        self.settings = settings
        self.registry = registry
        self.db = db
        self.llm = llm_router
        self.calc = calculator or CalculatorEngine()
        self.sessions = SessionStore()

    def _main_menu_buttons(self, niche: NicheConfig) -> list[list[InlineButton]]:
        return [
            [InlineButton(text="Рассчитать стоимость", callback_data="calc:start")],
            [
                InlineButton(text="Прайс и вопросы", callback_data="price:show"),
                InlineButton(text="Заявка на замер", callback_data="lead:start"),
            ],
            [
                InlineButton(text="Оценить сервис (QR)", callback_data="rev:open"),
                InlineButton(text="Сменить пример бизнеса", callback_data="niche:menu"),
            ],
        ]

    def _niche_picker_message(self) -> OutgoingMessage:
        rows: list[list[InlineButton]] = []
        for niche in self.registry.all():
            rows.append(
                [
                    InlineButton(
                        text=f"{niche.company_name} — {niche.title}",
                        callback_data=f"niche:set:{niche.niche_id}",
                    )
                ]
            )
        rows.append([InlineButton(text="Назад в меню", callback_data="menu:home")])
        return OutgoingMessage(
            text=(
                "Выберите готовый пример бизнеса — бот сразу переключит прайс, "
                "формулу калькулятора, частые вопросы и PDF-смету:"
            ),
            buttons=rows,
        )

    def _welcome_message(self, niche: NicheConfig) -> OutgoingMessage:
        samples = "\n".join(f"• {q}" for q in niche.sample_questions[:3])
        extra = f"\n\nМожно просто написать вопрос текстом, например:\n{samples}" if samples else ""
        return OutgoingMessage(
            text=f"{niche.greeting}{extra}",
            buttons=self._main_menu_buttons(niche),
        )

    async def handle(self, event: IncomingEvent) -> EngineResponse:
        """Единая точка входа для всех событий из любого мессенджера."""
        user_row = await self.db.upsert_user(
            channel=event.channel,
            external_user_id=event.user_id,
            username=event.username,
            full_name=event.full_name,
        )
        session = self.sessions.get(event.channel, event.user_id, default_niche=self.settings.default_niche)
        if user_row.get("current_niche") and self.registry.has(user_row["current_niche"]):
            session.niche_id = user_row["current_niche"]

        # 1. Обработка deep-link запуска (/start <payload> или MAX bot_started)
        if event.start_payload:
            return await self._handle_start_payload(event, session, event.start_payload.strip())

        # 2. Обработка нажатий inline-кнопок
        if event.callback_data:
            return await self._handle_callback(event, session, event.callback_data.strip())

        # 3. Если пришёл контакт через кнопку request_contact
        if event.contact_phone:
            return await self._handle_contact_input(event, session, event.contact_phone)

        raw_text = (event.text or "").strip()
        if not raw_text:
            return EngineResponse(messages=[self._welcome_message(self.registry.get(session.niche_id))])

        # 4. Команды со слешем
        if raw_text.startswith("/"):
            return await self._handle_command(event, session, raw_text)

        # 5. Анти-флуд только для свободных текстовых сообщений
        allowed, reason = await self.db.check_and_record_rate_limit(
            key=f"{event.channel}:{event.user_id}",
            max_per_30s=self.settings.rate_limit_max_per_30s,
            max_per_hour=self.settings.rate_limit_max_per_hour,
        )
        if not allowed:
            return EngineResponse(messages=[OutgoingMessage(text=reason)])

        return await self._handle_text(event, session, raw_text)

    async def _handle_start_payload(
        self, event: IncomingEvent, session: UserSession, payload: str
    ) -> EngineResponse:
        low = payload.lower()
        if low.startswith("review_"):
            target = low.removeprefix("review_")
            if self.registry.has(target):
                session.niche_id = target
                await self.db.set_user_niche(event.channel, event.user_id, target)
            self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)
            niche = self.registry.get(session.niche_id)
            return EngineResponse(
                messages=[
                    OutgoingMessage(
                        text=(
                            f"Оцените, пожалуйста, работу «{niche.company_name}» по шкале от 1 до 5.\n"
                            "Если всё понравилось — подскажем удобную ссылку на карты. "
                            "Если что-то пошло не так — передадим лично руководителю."
                        ),
                        buttons=build_rating_keyboard(niche.niche_id),
                    )
                ]
            )

        if self.registry.has(low):
            session.niche_id = low
            await self.db.set_user_niche(event.channel, event.user_id, low)

        self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)
        niche = self.registry.get(session.niche_id)
        return EngineResponse(messages=[self._welcome_message(niche)])

    async def _handle_command(
        self, event: IncomingEvent, session: UserSession, raw_text: str
    ) -> EngineResponse:
        parts = raw_text.split(maxsplit=1)
        cmd = parts[0].lower().split("@")[0]
        arg = parts[1].strip() if len(parts) > 1 else ""

        if cmd == "/start":
            if arg:
                return await self._handle_start_payload(event, session, arg)
            self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)
            return EngineResponse(messages=[self._welcome_message(self.registry.get(session.niche_id))])

        if cmd in {"/help", "/menu"}:
            self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)
            return EngineResponse(messages=[self._welcome_message(self.registry.get(session.niche_id))])

        if cmd == "/calc":
            return self._start_calculator(event, session)

        if cmd == "/niche":
            return EngineResponse(messages=[self._niche_picker_message()])

        if cmd == "/demo_links":
            return self._build_demo_links()

        is_admin = event.is_admin_override or self.settings.is_admin(event.channel, event.user_id)
        if cmd == "/admin":
            if not is_admin:
                return EngineResponse(
                    messages=[OutgoingMessage(text="Раздел /admin доступен только владельцу бота.")]
                )
            return await self._build_admin_dashboard()

        if cmd == "/reload":
            if not is_admin:
                return EngineResponse(
                    messages=[OutgoingMessage(text="Команда /reload доступна только владельцу бота.")]
                )
            result = await self.registry.reload()
            if result["ok"]:
                ext = f"\nВнешняя таблица загружена: {result['external_loaded']}" if result.get("external_loaded") else ""
                return EngineResponse(
                    messages=[
                        OutgoingMessage(
                            text=(
                                f"База знаний перезагружена без рестарта.\n"
                                f"Активных ниш: {result['count']} ({', '.join(result['niches'])}){ext}"
                            )
                        )
                    ]
                )
            return EngineResponse(
                messages=[
                    OutgoingMessage(
                        text=f"Не удалось перезагрузить таблицу (оставлена рабочая версия):\n{result['error']}"
                    )
                ]
            )

        return EngineResponse(
            messages=[
                OutgoingMessage(
                    text="Неизвестная команда. Используйте /start, /calc, /niche или /demo_links.",
                    buttons=self._main_menu_buttons(self.registry.get(session.niche_id)),
                )
            ]
        )

    def _build_demo_links(self) -> EngineResponse:
        tg_uname = self.settings.bot_username or "<BOT_USERNAME>"
        max_uname = self.settings.max_bot_username or "<MAX_BOT_USERNAME>"
        lines = ["Готовые персональные ссылки для показа клиентам:", "", "Telegram:"]
        for niche in self.registry.all():
            lines.append(f"• {niche.title}: https://t.me/{tg_uname}?start={niche.niche_id}")
        lines.append("")
        lines.append("MAX:")
        for niche in self.registry.all():
            lines.append(f"• {niche.title}: https://max.ru/{max_uname}?start={niche.niche_id}")
        lines.append("")
        lines.append("QR-перехват плохих отзывов:")
        for niche in self.registry.all():
            lines.append(f"• Отзыв ({niche.company_name}):")
            lines.append(f"  Telegram: https://t.me/{tg_uname}?start=review_{niche.niche_id}")
            lines.append(f"  MAX: https://max.ru/{max_uname}?start=review_{niche.niche_id}")
        return EngineResponse(messages=[OutgoingMessage(text="\n".join(lines))])

    async def _build_admin_dashboard(self) -> EngineResponse:
        stats = await self.db.get_admin_stats()
        recent = await self.db.list_recent_leads(limit=5)
        limit_rub = self.settings.daily_llm_budget_rub
        lines = [
            "Сводка владельца",
            f"Пользователей: {stats['users_total']}",
            f"Заявок на замер: {stats['leads_total']}",
            f"Эскалаций: {stats['escalations_total']}",
            f"Отзывы: {stats['reviews_positive']} на карты / {stats['reviews_intercepted']} перехвачено",
            f"Расход ИИ за сегодня: {stats['llm_spend_today_rub']:.4f} ₽ из {limit_rub:.2f} ₽ ({stats['llm_calls_today']} запр.)",
            "",
        ]
        if recent:
            lines.append("Последние обращения:")
            for r in recent:
                st = LEAD_STATUS_LABELS.get(r["status"], r["status"])
                kind = "Эск." if r["source_type"] == "escalation" else "Заявка"
                lines.append(f"• #{r['id']} [{kind}] {r['client_name']} ({r['contact']}) — {st}")
        else:
            lines.append("Обращений пока нет.")

        buttons = [
            [
                InlineButton(text="Выгрузить заявки (CSV)", callback_data="admin:export_csv"),
                InlineButton(text="Перезагрузить прайс", callback_data="admin:reload"),
            ],
            [InlineButton(text="В меню", callback_data="menu:home")],
        ]
        return EngineResponse(messages=[OutgoingMessage(text="\n".join(lines), buttons=buttons)])

    def _start_calculator(self, event: IncomingEvent, session: UserSession) -> EngineResponse:
        niche = self.registry.get(session.niche_id)
        session.mode = "calc_unit"
        session.calc_params = {}
        c = niche.calc
        preset_row = [
            InlineButton(
                text=f"{str(int(v)) if float(v).is_integer() else str(v).replace('.', ',')} {c.unit_short}",
                callback_data=f"calc_u:{v}",
            )
            for v in c.unit_presets[:4]
        ]
        return EngineResponse(
            messages=[
                OutgoingMessage(
                    text=(
                        f"Калькулятор «{niche.company_name}» (без телефона до цены).\n"
                        f"Шаг 1 из 4. Укажите объём: {c.unit_label}\n"
                        f"Выберите кнопку или введите число от {c.unit_min:g} до {c.unit_max:g}."
                    ),
                    buttons=[preset_row, [InlineButton(text="Отмена", callback_data="menu:home")]],
                )
            ]
        )

    def _format_calc_selection(self, niche: NicheConfig, params: dict[str, Any] | None) -> str:
        """Формирует компактную строку уже выбранных параметров калькулятора."""
        if not params:
            return ""
        c = niche.calc
        parts: list[str] = []
        if "unit" in params:
            try:
                u = float(params["unit"])
                u_str = str(int(u)) if u.is_integer() else str(round(u, 2)).replace(".", ",")
                parts.append(f"{u_str} {c.unit_short}")
            except (TypeError, ValueError):
                pass
        for key_name, options in ((c.step1_key, c.step1_options), (c.step2_key, c.step2_options)):
            chosen = params.get(key_name)
            if chosen:
                label = next((o.label for o in options if o.key == chosen), str(chosen))
                parts.append(label)
        return f"Выбрано: {' · '.join(parts)}" if parts else ""

    def _calc_step_message(
        self,
        niche: NicheConfig,
        step_num: int,
        params: dict[str, Any] | None = None,
    ) -> OutgoingMessage:
        c = niche.calc
        if step_num == 1:
            title, opts, prefix = f"Шаг 2 из 4. {c.step1_title}", c.step1_options, "calc_1"
        elif step_num == 2:
            title, opts, prefix = f"Шаг 3 из 4. {c.step2_title}", c.step2_options, "calc_2"
        else:
            title, opts, prefix = f"Шаг 4 из 4. {c.step3_title}", c.step3_options, "calc_3"

        selected = self._format_calc_selection(niche, params)
        text = f"{selected}\n\n{title}" if selected else title
        rows = [[InlineButton(text=o.label, callback_data=f"{prefix}:{o.key}")] for o in opts]
        rows.append([InlineButton(text="В меню", callback_data="menu:home")])
        return OutgoingMessage(text=text, buttons=rows)

    def _estimate_response(self, niche: NicheConfig, est: EstimateResult) -> EngineResponse:
        buttons = [
            [InlineButton(text="Скачать PDF-расчёт", callback_data="calc:pdf")],
            [InlineButton(text="Оставить заявку на замер", callback_data="lead:start")],
            [
                InlineButton(text="Пересчитать", callback_data="calc:start"),
                InlineButton(text="В меню", callback_data="menu:home"),
            ],
        ]
        return EngineResponse(messages=[OutgoingMessage(text=est.format_summary_text(), buttons=buttons)])

    def _price_summary_message(self, niche: NicheConfig) -> OutgoingMessage:
        lines = [f"Прайс «{niche.company_name}» ({niche.city}):", ""]
        for p in niche.prices[:8]:
            p_str = (
                _format_money(int(p.price_from))
                if p.price_from == p.price_to
                else f"{_format_money(int(p.price_from))} – {_format_money(int(p.price_to))}"
            )
            lines.append(f"• {p.name}: {p_str} / {p.unit}")
        lines.append("")
        lines.append(f"Адрес: {niche.address}")
        lines.append(f"График: {niche.hours}")
        lines.append(f"Сроки: {niche.lead_time}")
        lines.append("Напишите любой вопрос обычным сообщением — отвечу строго по таблице.")
        return OutgoingMessage(
            text="\n".join(lines),
            buttons=[
                [InlineButton(text="Рассчитать стоимость", callback_data="calc:start")],
                [InlineButton(text="Оставить заявку", callback_data="lead:start")],
                [InlineButton(text="В меню", callback_data="menu:home")],
            ],
        )

    async def _handle_callback(
        self, event: IncomingEvent, session: UserSession, data: str
    ) -> EngineResponse:
        niche = self.registry.get(session.niche_id)

        if data == "menu:home":
            prev_mode = session.mode
            self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)
            msg = self._welcome_message(niche)
            if prev_mode in {"lead_contact", "review_contact"}:
                msg.remove_reply_keyboard = True
            return EngineResponse(messages=[msg])

        if data == "niche:menu":
            return EngineResponse(messages=[self._niche_picker_message()])

        if data.startswith("niche:set:"):
            target = data.split(":", 2)[2]
            if self.registry.has(target):
                session.niche_id = target
                session.last_estimate = None
                await self.db.set_user_niche(event.channel, event.user_id, target)
            self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)
            new_niche = self.registry.get(session.niche_id)
            return EngineResponse(
                messages=[self._welcome_message(new_niche)],
                callback_toast=f"Выбрана ниша: {new_niche.company_name}",
            )

        if data == "price:show":
            return EngineResponse(messages=[self._price_summary_message(niche)])

        if data == "calc:start":
            return self._start_calculator(event, session)

        if data.startswith("calc_u:"):
            try:
                val = float(data.split(":", 1)[1])
            except ValueError:
                val = niche.calc.unit_default
            session.calc_params = {"unit": val}
            session.mode = "calc_step1"
            return EngineResponse(messages=[self._calc_step_message(niche, 1, session.calc_params)])

        if data.startswith("calc_1:"):
            session.calc_params[niche.calc.step1_key] = data.split(":", 1)[1]
            session.mode = "calc_step2"
            return EngineResponse(messages=[self._calc_step_message(niche, 2, session.calc_params)])

        if data.startswith("calc_2:"):
            session.calc_params[niche.calc.step2_key] = data.split(":", 1)[1]
            session.mode = "calc_step3"
            return EngineResponse(messages=[self._calc_step_message(niche, 3, session.calc_params)])

        if data.startswith("calc_3:"):
            session.calc_params[niche.calc.step3_key] = data.split(":", 1)[1]
            est = self.calc.calculate(niche, session.calc_params)
            session.last_estimate = est
            session.mode = "idle"
            return self._estimate_response(niche, est)

        if data == "calc:pdf":
            allowed_pdf, _ = await self.db.check_and_record_rate_limit(
                key=f"pdf:{event.channel}:{event.user_id}",
                max_per_30s=2,
                max_per_hour=15,
            )
            if not allowed_pdf:
                return EngineResponse(
                    messages=[
                        OutgoingMessage(
                            text="Слишком частые запросы на PDF-смету. Подождите 20–30 секунд и попробуйте снова."
                        )
                    ],
                    callback_toast="Лимит PDF",
                )
            est = session.last_estimate or self.calc.calculate(niche, {})
            session.last_estimate = est
            pdf_bytes = generate_estimate_pdf(niche, est, fonts_dir=self.settings.fonts_dir)
            return EngineResponse(
                messages=[
                    OutgoingMessage(
                        text=f"PDF-смета для «{niche.company_name}» готова.",
                        document=DocumentPayload(
                            filename="Предварительный_расчёт.pdf",
                            content=pdf_bytes,
                            caption=(
                                f"Предварительный расчёт: от {_format_money(est.price_min)} "
                                f"до {_format_money(est.price_max)}"
                            ),
                        ),
                        buttons=[
                            [InlineButton(text="Оставить заявку на замер", callback_data="lead:start")],
                            [InlineButton(text="В меню", callback_data="menu:home")],
                        ],
                    )
                ],
                callback_toast="Смета сформирована",
            )

        if data == "lead:start":
            session.mode = "lead_name"
            session.draft_source_type = "lead"
            return EngineResponse(
                messages=[
                    OutgoingMessage(
                        text=(
                            f"Оформляем заявку в «{niche.company_name}».\n"
                            f"{niche.measure_cta}\n\n"
                            "Как к вам обращаться? Напишите имя."
                        ),
                        buttons=[[InlineButton(text="Отмена", callback_data="menu:home")]],
                    )
                ]
            )

        if data == "esc:start":
            session.mode = "lead_name"
            session.draft_source_type = "escalation"
            return EngineResponse(
                messages=[
                    OutgoingMessage(
                        text=(
                            "Передам ваш вопрос менеджеру вместе с контекстом переписки.\n"
                            "Напишите ваше имя (на следующем шаге попросим контакт для ответа)."
                        ),
                        buttons=[[InlineButton(text="Отмена", callback_data="menu:home")]],
                    )
                ]
            )

        if data == "rev:open":
            return EngineResponse(
                messages=[
                    OutgoingMessage(
                        text=(
                            f"Симуляция QR-отзыва для «{niche.company_name}».\n"
                            "Выберите оценку от 1 до 5 — посмотрите, как 4–5 уходят на карты, "
                            "а 1–3 перехватываются и приходят руководителю."
                        ),
                        buttons=build_rating_keyboard(niche.niche_id),
                    )
                ]
            )

        if data == "rev:skip_contact":
            if session.mode == "review_contact" or session.draft_rating > 0:
                return await self._finish_review(event, session, contact="")
            return EngineResponse(messages=[self._welcome_message(niche)])

        if data.startswith("rev:"):
            parts = data.split(":")
            if len(parts) == 3:
                _, nid, rating_str = parts
                if self.registry.has(nid):
                    session.niche_id = nid
                    niche = self.registry.get(nid)
                try:
                    rating = max(1, min(5, int(rating_str)))
                except ValueError:
                    rating = 5
                if rating >= 4:
                    await self.db.create_review(
                        channel=event.channel,
                        external_user_id=event.user_id,
                        niche_id=niche.niche_id,
                        rating=rating,
                        comment="Положительная оценка по QR",
                    )
                    return EngineResponse(
                        messages=[
                            OutgoingMessage(
                                text=(
                                    f"Спасибо за высокую оценку ({rating} из 5)!\n"
                                    "Будем признательны за пару слов на картах — это занимает минуту:"
                                ),
                                buttons=build_positive_maps_keyboard(niche),
                            )
                        ]
                    )
                session.mode = "review_comment"
                session.draft_rating = rating
                session.draft_comment = ""
                return EngineResponse(
                    messages=[
                        OutgoingMessage(
                            text=(
                                f"Жаль, что опыт получился на {rating} из 5. "
                                "Напишите коротко, что именно пошло не так — передадим напрямую руководителю, "
                                "чтобы разобраться."
                            ),
                            buttons=[[InlineButton(text="Отмена", callback_data="menu:home")]],
                        )
                    ]
                )

        if data.startswith("lead_st:"):
            parts = data.split(":")
            if len(parts) == 3:
                lead_id = int(parts[1])
                new_status = parts[2]
                is_admin = event.is_admin_override or self.settings.is_admin(event.channel, event.user_id)
                existing = await self.db.get_lead(lead_id)
                if not existing:
                    return EngineResponse(
                        messages=[OutgoingMessage(text="Заявка не найдена.")],
                        callback_toast="Не найдено",
                    )
                if not is_admin:
                    if not self.settings.demo_mode:
                        return EngineResponse(
                            messages=[OutgoingMessage(text="Менять статусы может только владелец.")],
                            callback_toast="Нет доступа",
                        )
                    if (
                        int(existing["external_user_id"]) != int(event.user_id)
                        or existing["channel"] != event.channel
                    ):
                        return EngineResponse(
                            messages=[
                                OutgoingMessage(
                                    text="В демо-режиме можно менять статус только своих тестовых заявок."
                                )
                            ],
                            callback_toast="Нет доступа",
                        )
                updated = await self.db.update_lead_status(lead_id, new_status)
                if not updated:
                    return EngineResponse(
                        messages=[OutgoingMessage(text="Заявка не найдена.")],
                        callback_toast="Не найдено",
                    )
                lead_niche = self.registry.get(updated["niche_id"])
                card = build_lead_admin_card(updated, lead_niche, is_demo_preview=self.settings.demo_mode and not is_admin)
                return EngineResponse(
                    messages=[card],
                    callback_toast=f"Статус обновлён: {LEAD_STATUS_LABELS.get(new_status, new_status)}",
                )

        if data == "admin:export_csv":
            is_admin = event.is_admin_override or self.settings.is_admin(event.channel, event.user_id)
            if not is_admin:
                return EngineResponse(messages=[OutgoingMessage(text="Недостаточно прав для экспорта.")])
            csv_bytes = await self.db.export_leads_csv_bytes()
            return EngineResponse(
                messages=[
                    OutgoingMessage(
                        text="Экспорт заявок готов (кодировка UTF-8 BOM для Excel).",
                        document=DocumentPayload(filename="leads_export.csv", content=csv_bytes),
                    )
                ]
            )

        if data == "admin:reload":
            is_admin = event.is_admin_override or self.settings.is_admin(event.channel, event.user_id)
            if not is_admin:
                return EngineResponse(messages=[OutgoingMessage(text="Недостаточно прав.")])
            res = await self.registry.reload()
            msg = (
                f"Прайсы перезагружены ({res['count']} ниш)."
                if res["ok"]
                else f"Ошибка перезагрузки: {res['error']}"
            )
            return EngineResponse(messages=[OutgoingMessage(text=msg)])

        return EngineResponse(messages=[self._welcome_message(niche)])

    async def _handle_contact_input(
        self, event: IncomingEvent, session: UserSession, contact_phone: str
    ) -> EngineResponse:
        if session.mode == "review_contact":
            return await self._finish_review(event, session, contact_phone)
        if session.mode == "lead_contact":
            return await self._finish_lead(event, session, contact_phone)
        return await self._finish_lead(event, session, contact_phone)

    async def _handle_text(
        self, event: IncomingEvent, session: UserSession, text: str
    ) -> EngineResponse:
        niche = self.registry.get(session.niche_id)

        if session.mode == "calc_unit":
            m = re.search(r"\d+(?:[.,]\d+)?", text)
            if not m:
                return EngineResponse(
                    messages=[
                        OutgoingMessage(
                            text=f"Введите число от {niche.calc.unit_min:g} до {niche.calc.unit_max:g} или нажмите кнопку ниже."
                        )
                    ]
                )
            unit_val = float(m.group(0).replace(",", "."))
            session.calc_params = {"unit": max(niche.calc.unit_min, min(niche.calc.unit_max, unit_val))}
            session.mode = "calc_step1"
            return EngineResponse(messages=[self._calc_step_message(niche, 1, session.calc_params)])

        if session.mode == "lead_name":
            session.draft_name = text[:80]
            session.mode = "lead_contact"
            return EngineResponse(
                messages=[
                    OutgoingMessage(
                        text=(
                            f"Спасибо, {session.draft_name}! Оставьте телефон или @username в Telegram "
                            "(можно нажать кнопку отправки контакта ниже)."
                        ),
                        ask_contact=True,
                        contact_cancel_label="Отмена",
                        buttons=[[InlineButton(text="Отмена", callback_data="menu:home")]],
                    )
                ]
            )

        if session.mode == "lead_contact":
            if text.strip().lower() in {"отмена", "назад", "в меню"}:
                self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)
                msg = self._welcome_message(niche)
                msg.remove_reply_keyboard = True
                return EngineResponse(messages=[msg])
            if not _is_valid_contact(text):
                return EngineResponse(
                    messages=[
                        OutgoingMessage(
                            text="Пожалуйста, укажите номер телефона (от 10 цифр), @username или почту.",
                            ask_contact=True,
                            contact_cancel_label="Отмена",
                            buttons=[[InlineButton(text="Отмена", callback_data="menu:home")]],
                        )
                    ]
                )
            return await self._finish_lead(event, session, text)

        if session.mode == "review_comment":
            session.draft_comment = text[:800]
            session.mode = "review_contact"
            return EngineResponse(
                messages=[
                    OutgoingMessage(
                        text="Оставьте телефон или @username, чтобы руководитель мог связаться и решить вопрос (или нажмите «Без контакта»).",
                        ask_contact=True,
                        contact_cancel_label="Без контакта",
                        buttons=[[InlineButton(text="Без контакта", callback_data="rev:skip_contact")]],
                    )
                ]
            )

        if session.mode == "review_contact":
            low_t = text.strip().lower()
            if low_t == "отмена":
                self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)
                msg = self._welcome_message(niche)
                msg.remove_reply_keyboard = True
                return EngineResponse(messages=[msg])
            contact = "" if low_t in {"пропустить", "без контакта", "нет", "-"} else _clean_contact(text)
            return await self._finish_review(event, session, contact)

        # Обычный вопрос клиента в свободном виде
        await self.db.add_message(event.channel, event.user_id, niche.niche_id, "user", text)
        session.last_question = text

        # 1. Анти-инъекции и попытки выпросить огромную скидку
        guard = detect_injection_or_abuse(text, niche)
        if guard.blocked:
            await self.db.add_message(event.channel, event.user_id, niche.niche_id, "assistant", guard.reply)
            btns = (
                [[InlineButton(text="Передать запрос менеджеру", callback_data="esc:start")]]
                if guard.escalate
                else []
            )
            btns.append([InlineButton(text="Рассчитать стоимость", callback_data="calc:start")])
            return EngineResponse(messages=[OutgoingMessage(text=guard.reply, buttons=btns)])

        # 2. Если клиент сразу указал параметры для расчёта — считаем строго на Python
        parsed = self.calc.try_parse_free_text(niche, text)
        if parsed is not None:
            est = self.calc.calculate(niche, parsed)
            session.last_estimate = est
            reply_text = est.format_summary_text()
            await self.db.add_message(event.channel, event.user_id, niche.niche_id, "assistant", reply_text)
            return self._estimate_response(niche, est)

        # 3. Ответ строго по таблице через LLM (с дневным лимитом и запасным поиском)
        history = await self.db.get_recent_messages(event.channel, event.user_id, niche.niche_id, limit=6)
        price_ctx = self.registry.build_price_context(niche)
        llm_res = await self.llm.answer_question(
            niche=niche,
            price_context=price_ctx,
            user_question=text,
            history=history[:-1],
        )
        await self.db.add_message(event.channel, event.user_id, niche.niche_id, "assistant", llm_res.text)

        buttons: list[list[InlineButton]] = []
        if llm_res.escalate:
            buttons.append([InlineButton(text="Передать вопрос менеджеру", callback_data="esc:start")])
        buttons.append(
            [
                InlineButton(text="Рассчитать стоимость", callback_data="calc:start"),
                InlineButton(text="Заявка на замер", callback_data="lead:start"),
            ]
        )
        return EngineResponse(messages=[OutgoingMessage(text=llm_res.text, buttons=buttons)])

    async def _finish_lead(
        self, event: IncomingEvent, session: UserSession, contact_raw: str
    ) -> EngineResponse:
        niche = self.registry.get(session.niche_id)
        client_name = session.draft_name or event.full_name or "Клиент"
        contact = _clean_contact(contact_raw)
        est: EstimateResult | None = session.last_estimate
        source_type = session.draft_source_type or "lead"

        if source_type == "escalation":
            summary = f"Вопрос вне таблицы: «{session.last_question or 'не указан'}»"
        elif est is not None:
            summary = "; ".join(f"{k}: {v}" for k, v in est.params_display)
        else:
            summary = session.last_question or "Запрос на консультацию и замер"

        lead = await self.db.create_lead(
            channel=event.channel,
            external_user_id=event.user_id,
            niche_id=niche.niche_id,
            client_name=client_name,
            contact=contact,
            summary=summary,
            estimate_min=est.price_min if est else 0,
            estimate_max=est.price_max if est else 0,
            source_type=source_type,
        )
        self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)

        client_msg = OutgoingMessage(
            text=(
                f"Принято! Заявка #{lead['id']} передана менеджеру «{niche.company_name}».\n"
                f"Контакт: {contact}\n"
                "Ответим в ближайшее рабочее время."
            ),
            buttons=self._main_menu_buttons(niche),
            remove_reply_keyboard=True,
        )
        messages = [client_msg]
        admin_alerts: list[OutgoingMessage] = []

        if self.settings.demo_mode:
            messages.append(build_lead_admin_card(lead, niche, is_demo_preview=True))
        if not self.settings.is_admin(event.channel, event.user_id):
            admin_alerts.append(build_lead_admin_card(lead, niche, is_demo_preview=False))

        return EngineResponse(messages=messages, admin_alerts=admin_alerts)

    async def _finish_review(
        self, event: IncomingEvent, session: UserSession, contact: str
    ) -> EngineResponse:
        niche = self.registry.get(session.niche_id)
        review = await self.db.create_review(
            channel=event.channel,
            external_user_id=event.user_id,
            niche_id=niche.niche_id,
            rating=session.draft_rating or 2,
            comment=session.draft_comment or "Без комментария",
            contact=contact,
        )
        self.sessions.reset_flow(event.channel, event.user_id, self.settings.default_niche)

        messages = [
            OutgoingMessage(
                text=(
                    "Спасибо за честную обратную связь. Мы уже передали обращение руководителю "
                    f"«{niche.company_name}» — разберёмся и свяжемся с вами."
                ),
                buttons=self._main_menu_buttons(niche),
                remove_reply_keyboard=True,
            )
        ]
        alert_text = format_review_alert(niche, review)
        admin_alerts: list[OutgoingMessage] = []

        if self.settings.demo_mode:
            messages.append(
                OutgoingMessage(
                    text=f"[Пример приватного сигнала владельцу]\n\n{alert_text}",
                )
            )
        if not self.settings.is_admin(event.channel, event.user_id):
            admin_alerts.append(OutgoingMessage(text=alert_text, is_admin_alert=True))

        return EngineResponse(messages=messages, admin_alerts=admin_alerts)
