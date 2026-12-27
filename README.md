# NUR DOSTAVKA — полный исходный код

Сервис доставки (Душанбе): отправители заказывают доставку, курьеры выполняют.

## Состав проекта
- `android/` — Android-приложение «Нур Доставка» (отправители, Kotlin/Compose)
- `android-courier/` — Android-приложение «Нур Курьер» (курьеры, Kotlin/Compose)
- `web-nur-app/` — сайт отправителей (nurdostavka.rork.app), React/Vite
- `web-nur-kuryer/` — сайт курьеров (nur-kuryer.rork.app), React/Vite
- `web-nur-admin/` — админ-панель (цены, курьеры, статистика), React/Vite
- `backend/` — Supabase: edge functions (синхронизация, админ-API, фото, боты)
- `functions/` — Cloudflare Worker: коды подтверждения (SMS/Telegram), приватность, удаление аккаунта

## Возможности
- Обычные и мульти-заказы, тарифы пешком/мото/авто с ценами из админки
- Фото посылки, чат, статусы, баланс курьера, пополнения, рефералка
- Вход по коду (SMS через Payom.tj или Telegram-бот), 3 языка (ru/tj/en)
- Push-уведомления (FCM)
