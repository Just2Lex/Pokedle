# Архитектура Pokedle

## Общая схема

Pokedle — Next.js App Router-приложение. Страница `/` рендерит клиентский `GameApp`; игровые данные и проверка ответов обслуживаются серверными Route Handlers. Серверный код использует Node.js API (`node:crypto`, `node:fs`, `node:zlib`) и Sharp, поэтому API-маршруты объявляют `runtime = "nodejs"`.

```text
Browser
  ├─ Next.js page / GameApp (client)
  ├─ localStorage: SaveData (progress, preferences, statistics)
  └─ HttpOnly cookies: signed daily/endless sessions
       │
       ▼
Next.js Route Handlers
  ├─ daily puzzle / guess / hint
  ├─ endless round / guess / hint / next
  ├─ Pokémon options and image proxy
  └─ clue-image (TCG card and server-rendered silhouette)
       │
       ├─ database/pokemon.json (canonical catalog)
       ├─ database/media/ (local media)
       ├─ optional remote JSON catalog / remote assets
       └─ Sharp image processing for silhouette previews
```

## Структура кода

| Путь | Ответственность |
|---|---|
| `src/app/page.tsx` | Корневая страница, подключает `GameApp` |
| `src/app/layout.tsx` | HTML layout, metadata, шрифты и глобальный CSS |
| `src/app/globals.css` | Общие стили, темы и адаптивная раскладка |
| `src/components/GameApp.tsx` | Основной клиентский координатор игры, состояние, запросы API, сохранения и игровой UI |
| `src/components/screens/` | Домашний экран, бесконечный режим, настройки и статистика |
| `src/config/game.ts` | Список режимов и клиентские константы |
| `src/types/pokemon.ts` | Модели каталога, игровых состояний и ответов API |
| `src/lib/game-calendar.ts` | Игровая дата и следующий сброс по Europe/Moscow |
| `src/lib/daily.ts` | HMAC-выбор ежедневных целей, payload и конфигурация функций |
| `src/lib/game-logic.ts` | Сравнение Classic-полей |
| `src/lib/session.ts` | Подписанная cookie ежедневной сессии |
| `src/lib/endless.ts` | Детерминированные наборы бесконечных раундов |
| `src/lib/endless-session.ts` | Подписанная cookie бесконечного режима |
| `src/lib/pokemon-data.ts` | Загрузка, проверка, кэширование каталога и разрешение URL медиа |
| `src/lib/image-asset.ts` | Безопасная загрузка локальных/удалённых изображений |
| `src/lib/silhouette-geometry.ts` | Геометрия и прогресс раскрытия силуэта |
| `src/lib/silhouette-image.ts` | Обработка изображения силуэта и создание WebP-preview |
| `src/lib/pokemon-filter.ts` | Фильтрация и сортировка вариантов Pokémon |
| `src/app/api/` | Серверные endpoints |

## Поток ежедневной игры

1. Клиент загружает `GET /api/puzzle?language=ru|en`.
2. Сервер рассчитывает дату по `Europe/Moscow`, получает каталог и выбирает четыре цели.
3. Сервер возвращает метаданные и подсказки, но не ID/имя правильных ответов. Одновременно создаётся или продолжается подписанная cookie `dexday_session`.
4. Клиент загружает список вариантов через `GET /api/pokemon` и локально отображает сохранённый прогресс.
5. При выборе варианта клиент отправляет `POST /api/guess`.
6. Сервер проверяет дату, cookie, повторные попытки, режим и ID из каталога, сравнивает ответ и возвращает Classic-feedback или solution при победе. Новое состояние подписанной cookie отправляется в ответе.
7. Клиент записывает результат в `localStorage`.

## Поток бесконечного режима

1. `GET /api/endless?language=ru|en` загружает текущий раунд или создаёт раунд 1.
2. Сервер строит детерминированную колоду из каталога и выбирает четыре разные цели.
3. Состояние раунда и попыток хранится в подписанной cookie `pokedle_endless_session`; клиентский прогресс — в `localStorage`.
4. `/api/endless/guess` проверяет ответы; `/api/endless/hint` выдаёт подсказки.
5. Когда все четыре режима решены, клиент отправляет `POST /api/endless/next`; сервер проверяет завершение, строит следующий набор и меняет cookie.

## Источники данных и медиа

Канонический каталог — `database/pokemon.json`. `getPokemonCatalog()`:

- сначала использует in-memory кэш на 5 минут;
- если задан `POKEMON_DATA_URL`, пытается загрузить удалённый JSON;
- при неудаче удалённой загрузки пробует последний локальный кэш `database/.cache/pokemon.json`, затем встроенный `database/pokemon.json`;
- если удалённый URL не задан, сначала читает встроенный JSON, затем кэш.

Валидация runtime-каталога выполняется `validateCatalog()` из `pokemon-data.ts`. Дополнительные правила типов, habitats, цветов и наличия локальных файлов проверяет скрипт `scripts/validate-data.mjs`.

`getPokemonAssetUrl()` разрешает:
- прямые HTTP(S)-URL, сохранённые в записи;
- локальные пути внутри `database/` через `/database-assets/...`;
- относительные пути через `POKEMON_ASSET_BASE_URL` или базу, выведенную из `POKEMON_DATA_URL`;
- fallback-ресурсы PokeAPI для icon/artwork/silhouette, если явный ресурс отсутствует.

Загрузка удалённых картинок централизована в `loadImageAsset()`: разрешены HTTPS и allowlist хостов; проверяется конечный URL после redirect, MIME `image/*`, ограничение размера 8 MiB и тайм-аут 8 секунд.

## Состояние клиента и сервера

- `localStorage` (`pokedaily.save.v1`) хранит язык, настройку partial types, ежедневный прогресс, историю, статистику и сохранённый прогресс Endless.
- `dexday_session` хранит сжатое и HMAC-подписанное состояние ежедневных попыток, срок cookie — 2 дня.
- `pokedle_endless_session` хранит сжатое и HMAC-подписанное состояние бесконечного раунда, срок cookie — 1 год.
- Cookie имеют `HttpOnly`, `SameSite=Lax`, `Path=/`; в production добавляется `Secure`.
- Постоянной пользовательской базы, аккаунтов или межустройственной синхронизации в текущей реализации нет.

## Важные ограничения архитектуры

- Не переводить API, использующие Node.js built-ins или Sharp, в Edge Runtime.
- Не использовать `output: "export"`: приложению нужны серверные Route Handlers.
- Не полагаться на запись в локальную файловую систему на Vercel/serverless.
- Не помещать секреты в клиентские переменные `NEXT_PUBLIC_*`.
- Не раскрывать daily target в API payload до успешного ответа.
- Изменение каталога или секрета меняет детерминированный выбор целей; выпускайте изменения каталога с учётом текущего ежедневного цикла.
