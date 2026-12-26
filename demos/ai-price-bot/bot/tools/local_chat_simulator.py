"""Локальный CLI-симулятор живого BotEngine (работает без токенов мессенджеров)."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

BOT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BOT_ROOT))

from config import load_settings
from core.models import IncomingEvent
from main import build_runtime


async def run_cli() -> None:
    settings = load_settings()
    settings.db_path = BOT_ROOT / "tmp" / "cli_sim.db"
    engine, db, _ = await build_runtime(settings)
    user_id = 1001
    print("Локальный симулятор ИИ-бота по прайсу 24/7.")
    print("Команды: /start kitchen | /start remont | /start okna | /start auto | /calc | /admin | exit")
    print("Для нажатия кнопки введите её номер (#1, #2, ...).\n")

    last_buttons: list[tuple[str, str]] = []
    try:
        res = await engine.handle(
            IncomingEvent(
                channel="cli",
                user_id=user_id,
                chat_id=user_id,
                full_name="Тестовый клиент",
                start_payload=settings.default_niche,
                is_admin_override=True,
            )
        )
        while True:
            last_buttons = []
            idx = 1
            for msg in res.messages:
                print(f"\n[БОТ]\n{msg.text}")
                if msg.document:
                    out = BOT_ROOT / "tmp" / msg.document.filename
                    out.parent.mkdir(parents=True, exist_ok=True)
                    out.write_bytes(msg.document.content)
                    print(f"[ФАЙЛ СОХРАНЁН]: {out} ({len(msg.document.content)} байт)")
                for row in msg.buttons:
                    for b in row:
                        if b.callback_data:
                            last_buttons.append((b.text, b.callback_data))
                            print(f"  #{idx} {b.text}")
                            idx += 1
                        elif b.url:
                            print(f"  [ССЫЛКА] {b.text} -> {b.url}")

            try:
                raw = input("\nВЫ > ").strip()
            except (EOFError, KeyboardInterrupt):
                print("\nЗавершение симулятора.")
                break
            if not raw or raw.lower() in {"exit", "quit", "выход"}:
                break

            if raw.startswith("#") and raw[1:].isdigit():
                pos = int(raw[1:]) - 1
                if 0 <= pos < len(last_buttons):
                    cb = last_buttons[pos][1]
                    res = await engine.handle(
                        IncomingEvent(
                            channel="cli",
                            user_id=user_id,
                            chat_id=user_id,
                            full_name="Тестовый клиент",
                            callback_data=cb,
                            is_admin_override=True,
                        )
                    )
                    continue

            res = await engine.handle(
                IncomingEvent(
                    channel="cli",
                    user_id=user_id,
                    chat_id=user_id,
                    full_name="Тестовый клиент",
                    text=raw,
                    is_admin_override=True,
                )
            )
    finally:
        await db.close()


if __name__ == "__main__":
    try:
        asyncio.run(run_cli())
    except KeyboardInterrupt:
        pass
