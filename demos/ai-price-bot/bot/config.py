"""Конфигурация бота «ИИ-бот заявок и ответов по прайсу 24/7»."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

BOT_ROOT = Path(__file__).resolve().parent
PRESETS_DIR = BOT_ROOT / "knowledge" / "presets"
FONTS_DIR = BOT_ROOT / "assets" / "fonts"


def _parse_bool(value: str | None, default: bool = False) -> bool:
    """Преобразует строковый флаг из .env в bool."""
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on", "да"}


def _parse_int(value: str | None, default: int = 0) -> int:
    """Безопасно парсит целое число из .env."""
    if value is None or value.strip() == "":
        return default
    try:
        return int(value.strip())
    except ValueError:
        return default


def _parse_float(value: str | None, default: float = 0.0) -> float:
    """Безопасно парсит число с плавающей точкой из .env."""
    if value is None or value.strip() == "":
        return default
    try:
        return float(value.strip().replace(",", "."))
    except ValueError:
        return default


@dataclass
class Settings:
    """Настройки приложения, загружаемые из .env и переменных окружения."""

    # Telegram
    tg_bot_token: str = ""
    tg_webhook_url: str = ""
    tg_webhook_secret: str = ""
    bot_username: str = ""

    # MAX Bot API
    max_bot_token: str = ""
    max_bot_username: str = ""
    max_api_base_url: str = "https://platform-api.max.ru"
    max_webhook_url: str = ""
    max_webhook_secret: str = ""
    max_ca_bundle: str = ""

    # Администраторы
    admin_telegram_id: int = 0
    admin_max_user_id: int = 0
    admin_max_chat_id: int = 0

    # Провайдер нейросети
    llm_provider: str = "proxyapi"
    proxyapi_key: str = ""
    proxyapi_base_url: str = "https://api.proxyapi.ru"
    llm_model: str = "gemini-3.5-flash-lite"
    llm_fallback_model: str = "gemini-4-hydrogen"
    openai_base_url: str = ""
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    gemini_api_key: str = ""
    daily_llm_budget_rub: float = 20.0

    # Общие параметры
    demo_mode: bool = True
    default_niche: str = "kitchen"
    knowledge_source_url: str = ""
    db_path: Path = field(default_factory=lambda: BOT_ROOT / "data" / "bot.db")
    presets_dir: Path = PRESETS_DIR
    fonts_dir: Path = FONTS_DIR

    # Анти-флуд
    rate_limit_max_per_30s: int = 8
    rate_limit_max_per_hour: int = 60

    def is_admin(self, channel: str, external_user_id: int) -> bool:
        """Проверяет, является ли пользователь администратором канала."""
        if channel == "telegram" and self.admin_telegram_id:
            return int(external_user_id) == int(self.admin_telegram_id)
        if channel == "max":
            expected = self.admin_max_user_id or self.admin_max_chat_id
            if expected:
                return int(external_user_id) == int(expected)
        return False


def load_settings(env_path: Path | None = None) -> Settings:
    """Загружает настройки из указанного .env (по умолчанию рядом с bot/)."""
    target_env = env_path or (BOT_ROOT / ".env")
    if target_env.exists():
        load_dotenv(target_env, override=False)

    raw_db = (os.getenv("DB_PATH") or "data/bot.db").strip()
    db_path = Path(raw_db)
    if not db_path.is_absolute():
        db_path = BOT_ROOT / db_path

    max_base = (os.getenv("MAX_API_BASE_URL") or "https://platform-api.max.ru").strip().rstrip("/")
    proxy_base = (os.getenv("PROXYAPI_BASE_URL") or "https://api.proxyapi.ru").strip().rstrip("/")

    return Settings(
        tg_bot_token=(os.getenv("TG_BOT_TOKEN") or "").strip(),
        tg_webhook_url=(os.getenv("TG_WEBHOOK_URL") or "").strip(),
        tg_webhook_secret=(os.getenv("TG_WEBHOOK_SECRET") or "").strip(),
        bot_username=(os.getenv("BOT_USERNAME") or "").strip().lstrip("@"),
        max_bot_token=(os.getenv("MAX_BOT_TOKEN") or "").strip(),
        max_bot_username=(os.getenv("MAX_BOT_USERNAME") or "").strip().lstrip("@"),
        max_api_base_url=max_base,
        max_webhook_url=(os.getenv("MAX_WEBHOOK_URL") or "").strip(),
        max_webhook_secret=(os.getenv("MAX_WEBHOOK_SECRET") or "").strip(),
        max_ca_bundle=(os.getenv("MAX_CA_BUNDLE") or "").strip(),
        admin_telegram_id=_parse_int(os.getenv("ADMIN_TELEGRAM_ID"), 0),
        admin_max_user_id=_parse_int(os.getenv("ADMIN_MAX_USER_ID"), 0),
        admin_max_chat_id=_parse_int(os.getenv("ADMIN_MAX_CHAT_ID"), 0),
        llm_provider=(os.getenv("LLM_PROVIDER") or "proxyapi").strip().lower(),
        proxyapi_key=(os.getenv("PROXYAPI_KEY") or "").strip(),
        proxyapi_base_url=proxy_base,
        llm_model=(os.getenv("LLM_MODEL") or "gemini-3.5-flash-lite").strip(),
        llm_fallback_model=(os.getenv("LLM_FALLBACK_MODEL") or "gemini-4-hydrogen").strip(),
        openai_base_url=(os.getenv("OPENAI_BASE_URL") or "").strip().rstrip("/"),
        openai_api_key=(os.getenv("OPENAI_API_KEY") or "").strip(),
        openai_model=(os.getenv("OPENAI_MODEL") or "gpt-4o-mini").strip(),
        gemini_api_key=(os.getenv("GEMINI_API_KEY") or "").strip(),
        daily_llm_budget_rub=max(0.0, _parse_float(os.getenv("DAILY_LLM_BUDGET_RUB"), 20.0)),
        demo_mode=_parse_bool(os.getenv("DEMO_MODE"), True),
        default_niche=(os.getenv("DEFAULT_NICHE") or "kitchen").strip().lower(),
        knowledge_source_url=(os.getenv("KNOWLEDGE_SOURCE_URL") or "").strip(),
        db_path=db_path,
        rate_limit_max_per_30s=max(1, _parse_int(os.getenv("RATE_LIMIT_MAX_PER_30S"), 8)),
        rate_limit_max_per_hour=max(5, _parse_int(os.getenv("RATE_LIMIT_MAX_PER_HOUR"), 60)),
    )
