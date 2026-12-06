"""Автотесты для SQLite, двух веток воронки, валидации, выдачи PDF и дожима +24ч."""

from pathlib import Path
from types import SimpleNamespace
import os
import sys
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

from aiogram.fsm.context import FSMContext
from aiogram.fsm.storage.base import StorageKey
from aiogram.fsm.storage.memory import MemoryStorage

# Добавляем папку bot/ в sys.path для запуска из любого рабочего каталога
BOT_DIR = Path(__file__).resolve().parent
if str(BOT_DIR) not in sys.path:
    sys.path.insert(0, str(BOT_DIR))

from config import Config, load_config
from db import get_lead, init_db, save_application, set_branch, upsert_user
from handlers import (
    FunnelStates,
    on_branch_chosen,
    on_check_subscription,
    on_contact_entered,
    on_name_entered,
    on_quiz_answer,
    validate_contact,
    validate_name,
)
from scheduler import process_due_followups


class FunnelBotTests(unittest.IsolatedAsyncioTestCase):
    """Проверяет ключевые сценарии бота-воронки."""

    async def asyncSetUp(self) -> None:
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp_dir.name) / "test_funnel.db"
        self.pdf_path = BOT_DIR.parent / "assets" / "guide.pdf"
        self.config = Config(
            bot_token="0000000000:TEST_TOKEN_ONLY",
            channel_id="@vector_rosta_demo_ch",
            channel_url="https://t.me/vector_rosta_demo_ch",
            db_path=self.db_path,
            guide_pdf_path=self.pdf_path,
        )
        await init_db(self.db_path)

    async def asyncTearDown(self) -> None:
        self.tmp_dir.cleanup()

    def _make_fsm(self, user_id: int) -> FSMContext:
        storage = MemoryStorage()
        key = StorageKey(bot_id=1, chat_id=user_id, user_id=user_id)
        return FSMContext(storage=storage, key=key)

    async def test_guide_pdf_exists_and_valid(self) -> None:
        """Проверяет наличие и PDF-сигнатуру локального файла assets/guide.pdf."""
        self.assertTrue(self.pdf_path.exists(), f"Файл не найден: {self.pdf_path}")
        raw = self.pdf_path.read_bytes()
        self.assertGreater(len(raw), 5000)
        self.assertTrue(raw.startswith(b"%PDF-"))

    async def test_db_no_duplicates_on_restart(self) -> None:
        """Проверяет отсутствие дублей при повторном вызове upsert_user."""
        await upsert_user(self.db_path, user_id=101, username="demo_user", full_name="Иван", now_ts=1000.0)
        await set_branch(self.db_path, user_id=101, branch="launch", now_ts=1005.0)
        await upsert_user(self.db_path, user_id=101, username="demo_user", full_name="Иван", now_ts=1010.0)

        import aiosqlite

        async with aiosqlite.connect(self.db_path) as db:
            async with db.execute("SELECT COUNT(*) FROM leads WHERE user_id = 101") as cur:
                count = (await cur.fetchone())[0]
        self.assertEqual(count, 1)

        lead = await get_lead(self.db_path, 101)
        self.assertIsNotNone(lead)
        self.assertEqual(lead["status"], "in_progress")
        self.assertIsNone(lead["branch"])

    async def test_branch_launch_subscription_and_pdf_delivery(self) -> None:
        """Проверяет проход ветки 'Запуск с нуля', отказ без подписки и выдачу PDF с подпиской."""
        user_id = 202
        await upsert_user(self.db_path, user_id=user_id, username="client_launch", full_name="Анна", now_ts=1000.0)
        fsm = self._make_fsm(user_id)

        mock_bot = AsyncMock()
        mock_msg = AsyncMock()
        user_obj = SimpleNamespace(id=user_id, username="client_launch", full_name="Анна")

        # Выбор ветки launch
        cb_branch = SimpleNamespace(from_user=user_obj, message=mock_msg, data="branch:launch", answer=AsyncMock())
        await on_branch_chosen(cb_branch, fsm, self.config)
        self.assertEqual(await fsm.get_state(), FunnelStates.launch_q1.state)

        # Ответы на 3 вопроса ветки
        for step in (1, 2, 3):
            cb_quiz = SimpleNamespace(
                from_user=user_obj,
                message=mock_msg,
                data=f"quiz:launch:{step}:0",
                answer=AsyncMock(),
            )
            await on_quiz_answer(cb_quiz, fsm, self.config)

        self.assertEqual(await fsm.get_state(), FunnelStates.checking_sub.state)

        # Сначала пользователь не подписан
        mock_bot.get_chat_member.return_value = SimpleNamespace(status="left")
        cb_sub_fail = SimpleNamespace(
            from_user=user_obj,
            message=mock_msg,
            bot=mock_bot,
            data="sub:check",
            answer=AsyncMock(),
        )
        await on_check_subscription(cb_sub_fail, fsm, self.config)
        mock_msg.answer_document.assert_not_awaited()

        # Затем подписывается и получает PDF
        mock_bot.get_chat_member.return_value = SimpleNamespace(status="member")
        cb_sub_ok = SimpleNamespace(
            from_user=user_obj,
            message=mock_msg,
            bot=mock_bot,
            data="sub:check",
            answer=AsyncMock(),
        )
        await on_check_subscription(cb_sub_ok, fsm, self.config)
        mock_msg.answer_document.assert_awaited_once()

        lead = await get_lead(self.db_path, user_id)
        self.assertEqual(lead["branch"], "launch")
        self.assertEqual(lead["status"], "pdf_received")
        self.assertIsNotNone(lead["quiz_q3"])

    async def test_branch_scale_application_and_validation(self) -> None:
        """Проверяет валидацию формы, ветку 'Масштабирование бизнеса' и запись заявки."""
        self.assertFalse(validate_name("123"))
        self.assertFalse(validate_name("А"))
        self.assertTrue(validate_name("Алексей Смирнов"))

        self.assertFalse(validate_contact("12345"))
        self.assertFalse(validate_contact("позвоните завтра"))
        self.assertTrue(validate_contact("+7 (900) 000-00-00"))
        self.assertTrue(validate_contact("@client_demo"))

        user_id = 303
        await upsert_user(self.db_path, user_id=user_id, username="client_scale", full_name="Алексей", now_ts=1000.0)
        fsm = self._make_fsm(user_id)
        user_obj = SimpleNamespace(id=user_id, username="client_scale", full_name="Алексей")
        mock_msg = AsyncMock()

        cb_branch = SimpleNamespace(from_user=user_obj, message=mock_msg, data="branch:scale", answer=AsyncMock())
        await on_branch_chosen(cb_branch, fsm, self.config)
        for step in (1, 2, 3):
            cb_quiz = SimpleNamespace(
                from_user=user_obj,
                message=mock_msg,
                data=f"quiz:scale:{step}:1",
                answer=AsyncMock(),
            )
            await on_quiz_answer(cb_quiz, fsm, self.config)

        await fsm.set_state(FunnelStates.waiting_name)
        msg_bad_name = SimpleNamespace(from_user=user_obj, text="99", answer=AsyncMock())
        await on_name_entered(msg_bad_name, fsm)
        self.assertEqual(await fsm.get_state(), FunnelStates.waiting_name.state)

        msg_ok_name = SimpleNamespace(from_user=user_obj, text="Алексей", answer=AsyncMock())
        await on_name_entered(msg_ok_name, fsm)
        self.assertEqual(await fsm.get_state(), FunnelStates.waiting_contact.state)

        msg_ok_contact = SimpleNamespace(from_user=user_obj, text="@client_demo", answer=AsyncMock())
        await on_contact_entered(msg_ok_contact, fsm, self.config)
        self.assertIsNone(await fsm.get_state())

        lead = await get_lead(self.db_path, user_id)
        self.assertEqual(lead["branch"], "scale")
        self.assertEqual(lead["status"], "lead_submitted")
        self.assertEqual(lead["followup_cancelled"], 1)
        self.assertEqual(lead["contact_info"], "@client_demo")

    async def test_followup_triggers_after_24h_once(self) -> None:
        """Проверяет срабатывание 24-часового дожима ровно один раз для незавершённого лида."""
        base_ts = 10000.0
        await upsert_user(self.db_path, user_id=404, username="late_user", full_name="Мария", now_ts=base_ts)
        await set_branch(self.db_path, user_id=404, branch="launch", now_ts=base_ts)

        bot_mock = AsyncMock()

        # Через 1 час дожим не должен срабатывать
        early_ids = await process_due_followups(bot_mock, self.db_path, now_ts=base_ts + 3600)
        self.assertEqual(early_ids, [])
        bot_mock.send_message.assert_not_awaited()

        # Через 24 часа + 1 секунду дожим должен уйти
        due_ids = await process_due_followups(bot_mock, self.db_path, now_ts=base_ts + 86401)
        self.assertEqual(due_ids, [404])
        bot_mock.send_message.assert_awaited_once()
        sent_text = bot_mock.send_message.call_args.kwargs["text"]
        self.assertIn("Запуск с нуля", sent_text)

        lead = await get_lead(self.db_path, 404)
        self.assertEqual(lead["status"], "followup_sent")
        self.assertEqual(lead["followup_sent"], 1)

        # Повторный запуск планировщика не должен отправлять дубль
        second_ids = await process_due_followups(bot_mock, self.db_path, now_ts=base_ts + 180000)
        self.assertEqual(second_ids, [])
        self.assertEqual(bot_mock.send_message.await_count, 1)

    async def test_followup_cancelled_when_lead_submitted(self) -> None:
        """Проверяет отмену 24-часового дожима, если клиент уже оставил заявку."""
        base_ts = 20000.0
        await upsert_user(self.db_path, user_id=505, username="buyer", full_name="Олег", now_ts=base_ts)
        await set_branch(self.db_path, user_id=505, branch="scale", now_ts=base_ts + 10)
        await save_application(
            self.db_path,
            user_id=505,
            contact_name="Олег",
            contact_info="+7 (900) 000-00-00",
            now_ts=base_ts + 20,
        )

        bot_mock = AsyncMock()
        due_ids = await process_due_followups(bot_mock, self.db_path, now_ts=base_ts + 100000)
        self.assertEqual(due_ids, [])
        bot_mock.send_message.assert_not_awaited()

    async def test_followup_not_cancelled_retroactively(self) -> None:
        """Проверяет, что уже отправленный дожим +24ч не отменяется задним числом после заявки."""
        base_ts = 30000.0
        user_id = 606
        await upsert_user(self.db_path, user_id=user_id, username="followup_lead", full_name="Светлана", now_ts=base_ts)
        await set_branch(self.db_path, user_id=user_id, branch="launch", now_ts=base_ts + 5)

        bot_mock = AsyncMock()
        due_ids = await process_due_followups(bot_mock, self.db_path, now_ts=base_ts + 86410)
        self.assertEqual(due_ids, [user_id])

        fsm = self._make_fsm(user_id)
        await fsm.update_data(contact_name="Светлана")
        await fsm.set_state(FunnelStates.waiting_contact)
        user_obj = SimpleNamespace(id=user_id, username="followup_lead", full_name="Светлана")
        msg_contact = SimpleNamespace(from_user=user_obj, text="@client_demo", answer=AsyncMock())

        await on_contact_entered(msg_contact, fsm, self.config)

        lead = await get_lead(self.db_path, user_id)
        self.assertEqual(lead["status"], "lead_submitted")
        self.assertEqual(lead["followup_sent"], 1)
        self.assertEqual(lead["followup_cancelled"], 0)
        reply_text = msg_contact.answer.call_args.args[0]
        self.assertNotIn("автодожим отменён", reply_text)

    async def test_lead_submitted_not_overwritten_by_pdf_or_old_buttons(self) -> None:
        """Проверяет, что нажатие старых кнопок PDF/ветки не затирает статус lead_submitted."""
        user_id = 707
        await upsert_user(self.db_path, user_id=user_id, username="done_lead", full_name="Павел", now_ts=40000.0)
        await set_branch(self.db_path, user_id=user_id, branch="scale", now_ts=40010.0)
        cancelled = await save_application(
            self.db_path,
            user_id=user_id,
            contact_name="Павел",
            contact_info="@client_demo",
            now_ts=40020.0,
        )
        self.assertTrue(cancelled)

        fsm = self._make_fsm(user_id)
        mock_bot = AsyncMock()
        mock_bot.get_chat_member.return_value = SimpleNamespace(status="member")
        mock_msg = AsyncMock()
        user_obj = SimpleNamespace(id=user_id, username="done_lead", full_name="Павел")

        cb_sub = SimpleNamespace(
            from_user=user_obj,
            message=mock_msg,
            bot=mock_bot,
            data="sub:check",
            answer=AsyncMock(),
        )
        await on_check_subscription(cb_sub, fsm, self.config)
        mock_msg.answer_document.assert_awaited_once()
        self.assertIsNone(await fsm.get_state())

        cb_branch = SimpleNamespace(
            from_user=user_obj,
            message=mock_msg,
            data="branch:launch",
            answer=AsyncMock(),
        )
        await on_branch_chosen(cb_branch, fsm, self.config)

        lead = await get_lead(self.db_path, user_id)
        self.assertEqual(lead["status"], "lead_submitted")
        self.assertEqual(lead["branch"], "scale")
        self.assertIsNone(await fsm.get_state())

    async def test_config_defaults_and_external_runtime_dir(self) -> None:
        """Проверяет актуальный дефолтный канал и загрузку внешнего конфига без секретов в demos/."""
        ext_dir = Path(self.tmp_dir.name) / "external_runtime"
        ext_dir.mkdir(parents=True, exist_ok=True)
        (ext_dir / ".env").write_text("BOT_TOKEN=123456:DUMMY_TEST_TOKEN\n", encoding="utf-8")

        with (
            patch.dict(os.environ, {}, clear=True),
            patch("config.BASE_DIR", Path(self.tmp_dir.name) / "public_bot_dir"),
            patch("config.RUNTIME_DIR", ext_dir),
        ):
            cfg = load_config()
            self.assertEqual(cfg.bot_token, "123456:DUMMY_TEST_TOKEN")
            self.assertEqual(cfg.channel_id, "@vector_rosta_demo_ch")
            self.assertEqual(cfg.channel_url, "https://t.me/vector_rosta_demo_ch")
            self.assertEqual(cfg.db_path, ext_dir / "funnel.db")


if __name__ == "__main__":
    unittest.main()
