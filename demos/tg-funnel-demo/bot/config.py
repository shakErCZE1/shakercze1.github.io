"""Загрузка конфигурации Telegram-бота из переменных окружения."""

from dataclasses import dataclass
import os
from pathlib import Path
from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parent
DEFAULT_PDF_PATH = BASE_DIR.parent / "assets" / "guide.pdf"
RUNTIME_DIR = Path(os.getenv("LOCALAPPDATA", str(Path.home()))) / "tg-funnel-demo"


@dataclass(slots=True)
class Config:
    """Параметры конфигурации бота-воронки."""

    bot_token: str
    channel_id: str
    channel_url: str
    db_path: Path
    guide_pdf_path: Path
    followup_delay_seconds: int = 86400
    scheduler_interval_seconds: int = 60


def _resolve_env_file(env_file: Path | None) -> Path | None:
    """Находит файл .env: локально рядом с ботом или во внешней приватной папке."""
    if env_file is not None:
        return env_file if env_file.exists() else None
    local_env = BASE_DIR / ".env"
    if local_env.exists():
        return local_env
    external_env = RUNTIME_DIR / ".env"
    if external_env.exists():
        return external_env
    return None


def load_config(env_file: Path | None = None) -> Config:
    """Считывает переменные окружения и возвращает объект Config."""
    resolved_env = _resolve_env_file(env_file)
    if resolved_env is not None:
        load_dotenv(dotenv_path=resolved_env, override=False)

    bot_token = os.getenv("BOT_TOKEN", "").strip()
    channel_id = os.getenv("CHANNEL_ID", "@vector_rosta_demo_ch").strip()
    channel_url = os.getenv("CHANNEL_URL", "https://t.me/vector_rosta_demo_ch").strip()

    raw_db_path = os.getenv("DB_PATH", "funnel.db").strip()
    db_path = Path(raw_db_path)
    if not db_path.is_absolute():
        db_base_dir = resolved_env.parent if resolved_env is not None else RUNTIME_DIR
        db_path = db_base_dir / db_path

    raw_pdf_path = os.getenv("GUIDE_PDF_PATH", str(DEFAULT_PDF_PATH)).strip()
    guide_pdf_path = Path(raw_pdf_path)
    if not guide_pdf_path.is_absolute():
        guide_pdf_path = BASE_DIR / guide_pdf_path

    delay_seconds = int(os.getenv("FOLLOWUP_DELAY_SECONDS", "86400"))
    interval_seconds = int(os.getenv("SCHEDULER_INTERVAL_SECONDS", "60"))

    return Config(
        bot_token=bot_token,
        channel_id=channel_id,
        channel_url=channel_url,
        db_path=db_path,
        guide_pdf_path=guide_pdf_path,
        followup_delay_seconds=delay_seconds,
        scheduler_interval_seconds=interval_seconds,
    )
