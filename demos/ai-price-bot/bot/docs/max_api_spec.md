# Спецификация официального MAX Bot API (актуально на декабрь 2026)

Документ составлен по официальным материалам `dev.max.ru` перед написанием адаптера `adapters/max/`.

## 1. Базовый URL и TLS

- **Базовый URL по умолчанию:** `https://platform-api.max.ru` — проверен на живом боте (`se1000020335_bot`), работает из коробки со строгой проверкой TLS (`HTTP 200` на `/me`, `/updates`, `/messages`, `/uploads`, `/answers`, `/actions`).
- **Альтернативный контур:** `https://platform-api2.max.ru` — требует установки корневого сертификата Минцифры РФ (`Russian Trusted Root CA`). В адаптере для этого предусмотрен параметр `MAX_CA_BUNDLE` (путь к PEM-связке), без отключения проверки TLS.
- Устаревший домен `botapi.max.ru` не использовать.

## 2. Авторизация и лимиты

- Передача токена в query-параметрах отключена.
- Единственный поддерживаемый способ — HTTP-заголовок:
  ```http
  Authorization: <access_token>
  ```
  (без префикса `Bearer`).
- Ориентировочные лимиты платформы:
  - до `~30 req/s` на бота;
  - до `2 req/s` на `POST /answers` в рамках одного чата.

## 3. Основные методы HTTP API

| Метод и путь | Назначение | Ключевые детали |
|---|---|---|
| `GET /me` | Профиль бота | Проверка токена и имени бота при старте |
| `GET /updates?limit=100&timeout=30&marker=<int64>&types=...` | Long Polling (отладка) | Возвращает `{"updates": [...], "marker": <int64>}`. Не работает при активной webhook-подписке. Параметр `marker` подтверждает прочтение предыдущей пачки |
| `POST /subscriptions` | Регистрация Webhook (продакшен) | HTTPS порт 443; тело: `{"url": "...", "update_types": [...], "secret": "..."}` |
| `DELETE /subscriptions?url=...` | Удаление Webhook | Снятие подписки |
| `POST /messages?user_id=...` или `?chat_id=...` | Отправка сообщения | JSON: `text`, `format` (`"markdown"` \| `"html"`), `attachments` (`inline_keyboard`, `file`) |
| `POST /answers?callback_id=...` | Ответ на callback-кнопку | JSON: `message` (обновление текста/клавиатуры на месте) и/или `notification` (краткий тост). **Важно:** пустое тело `{}` сервер отклоняет с `HTTP 400 proto.payload` (`'message' or 'notification' required`), поэтому адаптер всегда передаёт `message` или непустой `notification` |
| `POST /uploads?type=file` | Получение URL загрузки файла | Возвращает `url` (и опционально `token`). Далее бинарные данные грузятся `POST <url>` (`multipart/form-data`, поле `data`), после чего полученный `token` передаётся в `POST /messages` |
| `POST /chats/{chatId}/actions` | Индикатор действия | Тело `{"action": "typing_on"}` (другие значения: `sending_photo`, `sending_video`, `sending_audio`, `sending_file`) |

## 4. Клавиатура и вложения (`attachments`)

- Клавиатуры в MAX передаются как вложение `type: "inline_keyboard"`:
  ```json
  {
    "type": "inline_keyboard",
    "payload": {
      "buttons": [
        [{"type": "callback", "text": "Рассчитать", "payload": "calc:start"}],
        [{"type": "link", "text": "Открыть карты", "url": "https://yandex.ru/maps/..."}],
        [{"type": "request_contact", "text": "Отправить телефон"}]
      ]
    }
  }
  ```
- Ограничения: до `30` рядов, до `210` кнопок всего (до `7` в ряду для обычных кнопок и до `3` для `link`/`open_app`/`request_geo_location`).
- Файл (PDF):
  ```json
  {
    "type": "file",
    "payload": {
      "token": "<uploaded_file_token>"
    }
  }
  ```
- Поддерживаемые типы кнопок: `callback`, `link`, `open_app`, `request_geo_location`, `request_contact`, `clipboard`.

## 5. Входящие события (`update_type`)

### `bot_started`
```json
{
  "update_type": "bot_started",
  "timestamp": 1735226679188,
  "chat_id": 1234567890,
  "user": {"user_id": 1234567890, "name": "Иван", "username": "ivan_petrov"},
  "payload": "kitchen"
}
```
Поле `payload` приходит из deep-ссылки вида `https://max.ru/<bot_username>?start=kitchen` (длина до 128/512 символов по документации платформы).

### `message_created`
```json
{
  "update_type": "message_created",
  "timestamp": 1735226681000,
  "message": {
    "sender": {"user_id": 1234567890, "name": "Иван", "first_name": "Иван", "is_bot": false},
    "recipient": {"chat_id": 1234567890, "chat_type": "dialog"},
    "body": {
      "mid": "mid.000...",
      "seq": 123,
      "text": "Сколько стоит кухня 3 метра?",
      "attachments": []
    }
  }
}
```
При отправке контакта (`request_contact`) приходит вложение `type: "contact"` с `payload.vcf_info` (или `payload.vcfInfo`) в формате vCard — номер телефона извлекается из строки `TEL`.

### `message_callback`
```json
{
  "update_type": "message_callback",
  "timestamp": 1735226685000,
  "callback": {
    "callback_id": "cb_...",
    "payload": "calc:start",
    "user": {"user_id": 1234567890, "name": "Иван"}
  },
  "message": {
    "recipient": {"chat_id": 1234567890},
    "body": {"mid": "mid.000..."}
  }
}
```
*(В разных версиях payload `callback_id` и `chat_id` могут встречаться как внутри `callback`/`message.recipient`, так и на верхнем уровне — парсер адаптера поддерживает оба варианта безопасно.)*

> **Особенность личных диалогов MAX:** `user_id` пользователя и `chat_id` его личного диалога с ботом — это **два разных числа**. Поэтому в `.env` разделены `ADMIN_MAX_USER_ID` (проверка прав на `/admin` и `/reload`) и `ADMIN_MAX_CHAT_ID` (адрес доставки карточек заявок и отзывов).

## 6. Проверка подлинности Webhook

При настройке `POST /subscriptions` передаётся `secret`. В каждом входящем webhook-запросе MAX присылает заголовок `X-Max-Bot-Api-Secret`. Адаптер сравнивает его через `hmac.compare_digest` и возвращает `403` при несовпадении.
