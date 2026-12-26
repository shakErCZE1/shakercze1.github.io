# ИИ-бот заявок и ответов по прайсу 24/7 (Telegram + MAX)

Живые демо-боты:
- Telegram: **[@SibPriceDemoBot](https://t.me/SibPriceDemoBot)**
- MAX: **[se1000020335_bot](https://max.ru/se1000020335_bot?start=kitchen)**

Готовые deep-ссылки по 4 нишам:
- Кухни и шкафы: `https://t.me/SibPriceDemoBot?start=kitchen` · `https://max.ru/se1000020335_bot?start=kitchen`
- Ремонт и потолки: `https://t.me/SibPriceDemoBot?start=remont` · `https://max.ru/se1000020335_bot?start=remont`
- Окна и балконы: `https://t.me/SibPriceDemoBot?start=okna` · `https://max.ru/se1000020335_bot?start=okna`
- Автосервис / детейлинг: `https://t.me/SibPriceDemoBot?start=auto` · `https://max.ru/se1000020335_bot?start=auto`
- QR-перехват отзывов: `https://t.me/SibPriceDemoBot?start=review_kitchen` · `https://max.ru/se1000020335_bot?start=review_kitchen`

Готовый шаблон продающего бота для малого бизнеса: кухни, ремонт и потолки, окна, автосервис / детейлинг.
Вся логика, прайс, калькулятор, PDF-смета, перехват плохих отзывов по QR и SQLite-журнал работают в одном ядре для **Telegram** (`aiogram 3.x`) и **MAX** (`platform-api.max.ru`).

## Структура

- `core/` — единый диалоговый движок, анти-флуд, защита от фантазий и промпт-инъекций.
- `knowledge/` — загрузка прайса, FAQ, графика и коэффициентов из YAML, CSV, XLSX и публичной Google Таблицы + горячая перезагрузка `/reload`.
- `calculator/` — строго детерминированный расчёт вилки цены на Python (ИИ никогда не считает деньги сам).
- `pdf_gen/` — генератор брендированной PDF-сметы (`Предварительный_расчёт.pdf`) со встроенными OFL-шрифтами `IBM Plex Sans` + `JetBrains Mono` (полная кириллица и `₽` на Windows и Linux).
- `llm/` — сменный слой ИИ: ProxyAPI (`gemini-3.5-flash-lite`, запасная `gemini-4-hydrogen`, учёт `cost_rub`), OpenAI-compatible, прямой Gemini API, жёсткий дневной лимит `DAILY_LLM_BUDGET_RUB` и локальный поиск по таблице без ИИ.
- `reviews/` — перехват плохих отзывов по QR (`4–5 ★` → Яндекс Карты / 2ГИС, `1–3 ★` → приватный сигнал владельцу) + генератор QR PNG.
- `storage/` — асинхронный SQLite (`aiosqlite`), статусы заявок, расход ИИ, анти-флуд, выгрузка CSV (UTF-8 BOM для Excel).
- `adapters/telegram/` — `aiogram 3.x` (Long Polling + готовность к Webhook).
- `adapters/max/` — официальный MAX Bot API строго по [docs/max_api_spec.md](docs/max_api_spec.md).
- `tools/` — локальный CLI-симулятор (`local_chat_simulator.py`) и генератор QR-кодов (`generate_qr.py`).

## Быстрый старт (локально)

```powershell
python -m venv .venv
.\.venv\Scripts\pip install -r requirements-dev.txt
copy .env.example .env
# Заполните TG_BOT_TOKEN (и при необходимости MAX_BOT_TOKEN / PROXYAPI_KEY)
.\.venv\Scripts\python main.py
```

Локальный тест без токенов мессенджеров:

```powershell
.\.venv\Scripts\python tools\local_chat_simulator.py
```

## Автотесты

```powershell
.\.venv\Scripts\python -m pytest -v
```

Живой дымовой тест ProxyAPI:

```powershell
$env:RUN_LIVE_LLM="1"
.\.venv\Scripts\python -m pytest tests\test_live_proxyapi_smoke.py -v
```

## Документация

- [docs/CLIENT_SETUP.md](docs/CLIENT_SETUP.md) — перенастройка под нового клиента за 15–20 минут.
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) — сценарий показа владельцу бизнеса за 30 секунд.
- [docs/max_api_spec.md](docs/max_api_spec.md) — актуальная спецификация MAX Bot API (`platform-api.max.ru` по умолчанию + `platform-api2.max.ru`).
- [docs/design_notes.md](docs/design_notes.md) — заметка по визуальному разбору зарубежных референсов.

Контакт разработчика: `@snak_kozinak`.
