"""Обработчики команд, квиза 2 веток, проверки подписки и записи на консультацию."""

import logging
import re
from aiogram import F, Router
from aiogram.exceptions import TelegramBadRequest, TelegramForbiddenError
from aiogram.filters import CommandStart, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import (
    CallbackQuery,
    FSInputFile,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    Message,
)

from config import Config
from db import (
    get_lead,
    mark_pdf_received,
    save_application,
    save_quiz_answer,
    set_branch,
    upsert_user,
)


logger = logging.getLogger(__name__)
router = Router(name="funnel_router")


class FunnelStates(StatesGroup):
    """Состояния конечного автомата (FSM) двухветочной воронки."""

    choosing_branch = State()
    launch_q1 = State()
    launch_q2 = State()
    launch_q3 = State()
    scale_q1 = State()
    scale_q2 = State()
    scale_q3 = State()
    checking_sub = State()
    waiting_name = State()
    waiting_contact = State()


BRANCH_TITLES = {
    "launch": "Запуск с нуля",
    "scale": "Масштабирование бизнеса",
}

QUIZ_FLOW: dict[str, list[dict]] = {
    "launch": [
        {
            "state": FunnelStates.launch_q1,
            "question": "Шаг 1 из 3 (Запуск с нуля).\nКакой у вас сейчас статус проекта?",
            "options": [
                "Идея без первых продаж",
                "Есть продукт, нужен трафик",
                "Собираю первую воронку",
            ],
        },
        {
            "state": FunnelStates.launch_q2,
            "question": "Шаг 2 из 3.\nКакая главная цель на ближайшие 30 дней?",
            "options": [
                "Получить первые 20 заявок",
                "Упаковать лид-магнит и бота",
                "Настроить тестовую рекламу",
            ],
        },
        {
            "state": FunnelStates.launch_q3,
            "question": "Шаг 3 из 3.\nКакой стартовый бюджет на трафик планируете?",
            "options": [
                "До 30 000 руб.",
                "30 000 – 80 000 руб.",
                "От 80 000 руб.",
            ],
        },
    ],
    "scale": [
        {
            "state": FunnelStates.scale_q1,
            "question": "Шаг 1 из 3 (Масштабирование бизнеса).\nКакой текущий объём заявок в месяц?",
            "options": [
                "30–100 заявок",
                "100–300 заявок",
                "Более 300 заявок",
            ],
        },
        {
            "state": FunnelStates.scale_q2,
            "question": "Шаг 2 из 3.\nГде сейчас теряется больше всего конверсии?",
            "options": [
                "Лиды не доходят до созвона",
                "Ручная обработка менеджерами",
                "Нет системного дожима базы",
            ],
        },
        {
            "state": FunnelStates.scale_q3,
            "question": "Шаг 3 из 3.\nКакой ключевой KPI ставите команде?",
            "options": [
                "Снизить стоимость лида (CPL)",
                "Поднять конверсию в оплату",
                "Автоматизировать квалификацию",
            ],
        },
    ],
}


def validate_name(text: str) -> bool:
    """Проверяет корректность имени клиента (2–80 букв, допустимы пробелы и дефис)."""
    cleaned = (text or "").strip()
    if len(cleaned) < 2 or len(cleaned) > 80:
        return False
    return bool(re.fullmatch(r"[A-Za-zА-Яа-яЁё\s\-]{2,80}", cleaned)) and any(
        ch.isalpha() for ch in cleaned
    )


def validate_contact(text: str) -> bool:
    """Проверяет телефон (10–15 цифр) или Telegram @username (4–32 символа)."""
    cleaned = (text or "").strip()
    if re.fullmatch(r"@[A-Za-z0-9_]{4,32}", cleaned):
        return True
    digits = re.sub(r"\D", "", cleaned)
    if 10 <= len(digits) <= 15 and re.fullmatch(r"[\d\s\+\-\(\)]{10,25}", cleaned):
        return True
    return False


def build_branch_keyboard() -> InlineKeyboardMarkup:
    """Клавиатура выбора одной из двух веток воронки."""
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="Запуск с нуля", callback_data="branch:launch")],
            [InlineKeyboardButton(text="Масштабирование бизнеса", callback_data="branch:scale")],
        ]
    )


def build_quiz_keyboard(branch: str, step: int) -> InlineKeyboardMarkup:
    """Строит инлайн-клавиатуру для вопроса квиза (step: 1..3)."""
    options = QUIZ_FLOW[branch][step - 1]["options"]
    buttons = [
        [InlineKeyboardButton(text=option, callback_data=f"quiz:{branch}:{step}:{idx}")]
        for idx, option in enumerate(options)
    ]
    return InlineKeyboardMarkup(inline_keyboard=buttons)


def build_subscription_keyboard(channel_url: str) -> InlineKeyboardMarkup:
    """Клавиатура проверки подписки на канал перед выдачей PDF."""
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="Перейти в канал", url=channel_url)],
            [InlineKeyboardButton(text="Проверить подписку", callback_data="sub:check")],
        ]
    )


def build_consult_keyboard() -> InlineKeyboardMarkup:
    """Кнопка записи на консультацию после выдачи PDF."""
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="Записаться на консультацию", callback_data="consult:start")]
        ]
    )


@router.message(CommandStart())
async def cmd_start(message: Message, state: FSMContext, config: Config) -> None:
    """Точка входа /start: регистрирует пользователя и предлагает выбрать ветку."""
    user = message.from_user
    if user is None:
        return

    await upsert_user(
        db_path=config.db_path,
        user_id=user.id,
        username=user.username or "",
        full_name=user.full_name or "",
    )
    await state.set_state(FunnelStates.choosing_branch)

    await message.answer(
        "Здравствуйте! Вы в демо-воронке агентства «Вектор Роста».\n\n"
        "За 1 минуту подберём сценарий внедрения и откроем практический PDF-гайд "
        "«Система управляемого потока заявок».\n\n"
        "Выберите ваш текущий этап:",
        reply_markup=build_branch_keyboard(),
    )


@router.callback_query(F.data.startswith("branch:"))
async def on_branch_chosen(callback: CallbackQuery, state: FSMContext, config: Config) -> None:
    """Обрабатывает выбор ветки ('launch' или 'scale') и задаёт первый вопрос."""
    if callback.from_user is None or callback.message is None or callback.data is None:
        return

    lead = await get_lead(config.db_path, callback.from_user.id)
    if lead and lead["status"] == "lead_submitted":
        await callback.answer("Заявка уже оформлена. Нажмите /start для нового прохода.", show_alert=False)
        return

    branch = callback.data.split(":", maxsplit=1)[1]
    if branch not in QUIZ_FLOW:
        await callback.answer("Неизвестная ветка воронки", show_alert=True)
        return

    await set_branch(config.db_path, callback.from_user.id, branch)
    first_step = QUIZ_FLOW[branch][0]
    await state.set_state(first_step["state"])

    await callback.answer()
    await callback.message.answer(
        f"Выбран трек: «{BRANCH_TITLES[branch]}».\n\n{first_step['question']}",
        reply_markup=build_quiz_keyboard(branch, step=1),
    )


@router.callback_query(F.data.startswith("quiz:"))
async def on_quiz_answer(callback: CallbackQuery, state: FSMContext, config: Config) -> None:
    """Сохраняет ответ квиза и переводит пользователя на следующий шаг или проверку подписки."""
    if callback.from_user is None or callback.message is None or callback.data is None:
        return

    lead = await get_lead(config.db_path, callback.from_user.id)
    if lead and lead["status"] == "lead_submitted":
        await callback.answer("Заявка уже оформлена. Нажмите /start для нового прохода.", show_alert=False)
        return

    parts = callback.data.split(":")
    if len(parts) != 4:
        await callback.answer("Некорректные данные кнопки", show_alert=True)
        return

    _, branch, step_raw, idx_raw = parts
    if branch not in QUIZ_FLOW:
        await callback.answer("Неизвестный сценарий", show_alert=True)
        return

    try:
        step = int(step_raw)
        opt_idx = int(idx_raw)
        selected_answer = QUIZ_FLOW[branch][step - 1]["options"][opt_idx]
    except (ValueError, IndexError):
        await callback.answer("Вариант ответа устарел, нажмите /start", show_alert=True)
        return

    await save_quiz_answer(config.db_path, callback.from_user.id, step, selected_answer)
    await callback.answer()

    if step < len(QUIZ_FLOW[branch]):
        next_step = step + 1
        next_item = QUIZ_FLOW[branch][next_step - 1]
        await state.set_state(next_item["state"])
        await callback.message.answer(
            next_item["question"],
            reply_markup=build_quiz_keyboard(branch, step=next_step),
        )
        return

    await state.set_state(FunnelStates.checking_sub)
    await callback.message.answer(
        "Ответы зафиксированы.\n\n"
        f"Чтобы получить PDF-гайд «Система управляемого потока заявок», подпишитесь на канал "
        f"{config.channel_id} и нажмите «Проверить подписку».",
        reply_markup=build_subscription_keyboard(config.channel_url),
    )


@router.callback_query(F.data == "sub:check")
async def on_check_subscription(callback: CallbackQuery, state: FSMContext, config: Config) -> None:
    """Проверяет подписку через get_chat_member и выдаёт локальный PDF-файл."""
    if callback.from_user is None or callback.message is None or callback.bot is None:
        return

    user_id = callback.from_user.id
    is_subscribed = False

    try:
        member = await callback.bot.get_chat_member(chat_id=config.channel_id, user_id=user_id)
        is_subscribed = getattr(member, "status", None) in ("member", "administrator", "creator")
    except (TelegramBadRequest, TelegramForbiddenError) as exc:
        logger.warning("Не удалось проверить подписку user_id=%s: %s", user_id, exc)
        is_subscribed = False

    if not is_subscribed:
        await callback.answer("Подписка пока не найдена", show_alert=False)
        await callback.message.answer(
            f"Подписка на канал {config.channel_id} не обнаружена.\n"
            "Оформите подписку по кнопке ниже и повторите проверку.",
            reply_markup=build_subscription_keyboard(config.channel_url),
        )
        return

    if not config.guide_pdf_path.exists():
        await callback.answer("Файл гайда не найден на сервере", show_alert=True)
        logger.error("Отсутствует файл PDF: %s", config.guide_pdf_path)
        return

    lead = await get_lead(config.db_path, user_id)
    is_already_submitted = bool(lead and lead["status"] == "lead_submitted")
    current_state = await state.get_state()

    await callback.answer("Подписка подтверждена")
    document = FSInputFile(path=str(config.guide_pdf_path), filename="Vector_Rosta_Guide.pdf")

    if is_already_submitted:
        await callback.message.answer_document(
            document=document,
            caption="Подписка подтверждена. Вот ваш практический PDF-гайд!",
            reply_markup=None,
        )
        return

    await callback.message.answer_document(
        document=document,
        caption=(
            "Подписка подтверждена. Вот ваш практический PDF-гайд!\n\n"
            "Если хотите разобрать внедрение под ваш проект, запишитесь на короткую консультацию."
        ),
        reply_markup=build_consult_keyboard(),
    )
    await mark_pdf_received(config.db_path, user_id)
    if current_state not in (FunnelStates.waiting_name.state, FunnelStates.waiting_contact.state):
        await state.set_state(FunnelStates.checking_sub)


@router.callback_query(F.data == "consult:start")
async def on_consult_start(callback: CallbackQuery, state: FSMContext, config: Config) -> None:
    """Запускает сценарий сбора заявки (шаг ввода имени)."""
    if callback.from_user is None or callback.message is None:
        return

    lead = await get_lead(config.db_path, callback.from_user.id)
    if lead and lead["status"] == "lead_submitted":
        await callback.answer("Ваша заявка уже принята!", show_alert=False)
        return

    await callback.answer()
    await state.set_state(FunnelStates.waiting_name)
    await callback.message.answer(
        "Оформление заявки на консультацию (шаг 1 из 2).\n"
        "Напишите, пожалуйста, ваше имя:"
    )


@router.message(StateFilter(FunnelStates.waiting_name))
async def on_name_entered(message: Message, state: FSMContext) -> None:
    """Валидирует имя клиента и запрашивает телефон или @username."""
    text = (message.text or "").strip()
    if not validate_name(text):
        await message.answer(
            "Пожалуйста, укажите корректное имя (минимум 2 буквы, без цифр и спецсимволов)."
        )
        return

    await state.update_data(contact_name=text)
    await state.set_state(FunnelStates.waiting_contact)
    await message.answer(
        f"Принято, {text} (шаг 2 из 2).\n"
        "Укажите ваш номер телефона (например, +7 900 000-00-00) или Telegram @username:"
    )


@router.message(StateFilter(FunnelStates.waiting_contact))
async def on_contact_entered(message: Message, state: FSMContext, config: Config) -> None:
    """Валидирует контакт, сохраняет заявку в SQLite и отменяет автодожим +24ч."""
    if message.from_user is None:
        return

    contact = (message.text or "").strip()
    if not validate_contact(contact):
        await message.answer(
            "Контакт не распознан. Введите номер телефона (от 10 цифр) "
            "или Telegram-ник в формате @username."
        )
        return

    data = await state.get_data()
    contact_name = data.get("contact_name", message.from_user.full_name or "Клиент")

    followup_cancelled_now = await save_application(
        db_path=config.db_path,
        user_id=message.from_user.id,
        contact_name=contact_name,
        contact_info=contact,
    )
    await state.clear()

    cancel_note = " Запланированный 24-часовой автодожим отменён." if followup_cancelled_now else ""
    await message.answer(
        "Заявка успешно принята!\n\n"
        f"Имя: {contact_name}\n"
        f"Контакт: {contact}\n\n"
        f"Специалист «Вектор Роста» свяжется с вами в рабочее время.{cancel_note}"
    )


@router.message()
async def on_fallback_message(message: Message) -> None:
    """Подсказывает пользователю, если введён произвольный текст или опечатка."""
    await message.answer(
        "Для навигации по воронке используйте кнопки под сообщениями "
        "или введите команду /start, чтобы начать сценарий заново."
    )
