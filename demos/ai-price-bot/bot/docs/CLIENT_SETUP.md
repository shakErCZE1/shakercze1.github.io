# Перенастройка бота под нового клиента за 15–20 минут

1. **Создать бота у клиента или в своём аккаунте:**
   - Telegram: `@BotFather` → `/newbot` → получить `TG_BOT_TOKEN`.
   - MAX: кабинет разработчика `dev.max.ru` → раздел «Чат-боты» → получить `MAX_BOT_TOKEN` и `MAX_BOT_USERNAME`. По умолчанию используется `https://platform-api.max.ru` (работает со стандартным TLS); для альтернативного контура `https://platform-api2.max.ru` на Linux/VPS нужно указать корневой сертификат Минцифры через `MAX_CA_BUNDLE`.
2. **Подготовить одну таблицу прайса и FAQ:**
   - Скопируйте любой готовый CSV из `knowledge/presets/*_table.csv` в **Google Таблицы**.
   - Заполните блоки `meta` (название, город, адрес, график, гарантия, ссылки на Яндекс Карты / 2ГИС), `price`, `faq`, `calc_meta` и `calc_opt`.
   - Откройте доступ «Просматривать могут все, у кого есть ссылка» и вставьте URL таблицы в `KNOWLEDGE_SOURCE_URL` в `.env`.
3. **Настроить `.env`:**
   - `TG_BOT_TOKEN`, `MAX_BOT_TOKEN`, `MAX_BOT_USERNAME` (можно подключить сначала только один канал), `ADMIN_TELEGRAM_ID`, а для MAX раздельно `ADMIN_MAX_USER_ID` (права на `/admin` и `/reload`) и `ADMIN_MAX_CHAT_ID` (куда доставлять карточки заявок — в MAX эти два ID отличаются).
   - `PROXYAPI_KEY` (или переключить `LLM_PROVIDER=openai` / `gemini` / `fallback`).
   - `DAILY_LLM_BUDGET_RUB=20` (страховка от перерасхода ИИ).
   - `DEMO_MODE=false` на боевом запуске (чтобы карточки владельцу шли только в админ-чат).
4. **Запустить на VPS (Docker или systemd):**
   - `docker build -t ai-price-bot . && docker run -d --env-file .env -v /opt/data:/app/data ai-price-bot`
   - либо установить `deploy/ai-price-bot.service` в `/etc/systemd/system/`.
5. **Обновление цен без программиста:**
   - Владелец меняет цифры в Google Таблице → отправляет боту команду `/reload`. Бот валидирует таблицу и применяет изменения без перезапуска.
6. **QR-коды для отзывов (опционально):**
   - Запустите `python tools/generate_qr.py` и распечатайте QR-табличку на стойку администратора или наряд-заказ.
