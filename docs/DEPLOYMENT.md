# Развёртывание Pokedle

## Требования к хостингу

Pokedle — не статический сайт. Ему нужны:

- Next.js App Router и серверные Route Handlers;
- Node.js runtime (используются `node:crypto`, `node:fs`, `node:zlib`);
- Sharp для генерации preview режима Silhouette;
- доступ к каталогу и медиа либо к удалённому JSON/asset source;
- переменная окружения `PUZZLE_SECRET`.

Не использовать GitHub Pages или статический export как единственный runtime: API endpoints и серверная проверка игры не будут работать.

## Vercel

Текущая архитектура Next.js совместима с Vercel на уровне используемых API, но **размер медиа требует отдельной проверки перед production deployment** (см. раздел «Риск размера serverless-функций» ниже).

### Публикация из GitHub

1. Отправьте актуальный проект в GitHub.
2. Войдите в Vercel и выберите **Add New → Project**.
3. Импортируйте нужный GitHub-репозиторий.
4. Установите Root Directory в корень репозитория (`./`).
5. Framework Preset должен определиться как Next.js.
6. Install Command: `npm ci` (или оставить рекомендуемое Vercel значение, если оно выполняет `npm install`; для воспроизводимой установки предпочтителен `npm ci`).
7. Build Command: `npm run build`.
8. Добавьте `PUZZLE_SECRET` в Environment Variables для Production и Preview. Для production используйте случайную строку не короче 24 символов, например результат `openssl rand -hex 32`.
9. Не включайте `ENABLE_TEST_RESET` и `ENABLE_MANUAL_CARD_EDIT` для публичного production.
10. Запустите Deploy и проверьте все режимы, ежедневную дату, изображения и Endless.

После изменения Environment Variables требуется новый deployment.

### Переменные окружения

| Переменная | Vercel |
|---|---|
| `PUZZLE_SECRET` | Обязательно. Один и тот же секрет должен использоваться всеми production-инстансами одного deployment. |
| `POKEMON_DATA_URL` | Необязательно. Удалённый JSON имеет приоритет над встроенным. |
| `POKEMON_DATA_TOKEN` | Необязательно, если удалённый каталог приватный. |
| `POKEMON_ASSET_BASE_URL` | Необязательно для относительных медиа удалённого каталога. Указывает на базовую папку `database/`. |
| `POKEMON_EXTRA_ASSET_HOSTS` | Только если используемые изображения размещены на дополнительных HTTPS-хостах. |
| `PARTIAL_TYPES` | Необязательно; `false` выключает частичные совпадения типов по умолчанию. |
| `ENABLE_TEST_RESET` | Оставить `false`/не задавать. |
| `ENABLE_MANUAL_CARD_EDIT` | Не поддерживается на Vercel; не включать. |
| `MANUAL_CARD_EDIT_TOKEN` | Не нужен на Vercel. |

### Ограничение ручного редактора карточек

`POST /api/admin/card` пишет изменения в `database/pokemon.json`. В production это разрешено только на self-hosted Node.js при `ENABLE_MANUAL_CARD_EDIT=true` и корректном `MANUAL_CARD_EDIT_TOKEN`. В коде `isManualCardEditingEnabled()` явно запрещает функцию при `VERCEL=1` и при наличии `POKEMON_DATA_URL`. На Vercel назначайте карточки через изменение JSON/`manual-card-links.json` в Git и новый deployment.

### Риск размера serverless-функций — требуется решить/проверить

В текущем `next.config.ts` задано:

```ts
outputFileTracingIncludes: {
  "/api/*": ["./database/pokemon.json", "./database/media/**/*"],
}
```

То есть Next.js явно включает каталог медиа в трассировку API-маршрутов. В аудированном архиве `database/media/` занимает примерно **280 MiB** (без учёта `database/.sync-cache/`). Это может привести к слишком большим serverless-функциям или deployment artifacts на хостинге с ограничениями размера. Полный production build и Vercel deployment в рамках аудита не запускались.

**Не считать Vercel-развёртывание подтверждённым, пока не выполнен production build и не проверены размеры сформированных функций.** Если размер превышает лимиты платформы, потребуется отдельное техническое изменение: пересмотреть `outputFileTracingIncludes`/разделение файлов и/или вынести медиа в удалённое хранилище с корректной настройкой `POKEMON_ASSET_BASE_URL`. Простое добавление remote URL само по себе не отключает текущий `outputFileTracingIncludes`.

### Обновление каталога и ежедневные задания

`POKEMON_DATA_URL`, если задан, имеет приоритет над локальным JSON. Убедитесь, что удалённый каталог соответствует версии приложения. Изменение состава или порядка каталога может поменять HMAC-цели текущего дня. Публикуйте обновления базы после московского сброса, если не планируете менять текущие загадки.

## Self-hosted Node.js

На собственном сервере можно запускать приложение обычным Node.js процессом:

```bash
npm ci
npm run build
npm run start
```

Перед запуском установите `NODE_ENV=production` и задайте `PUZZLE_SECRET`. Разместите reverse proxy (например, Nginx/Caddy) с HTTPS перед приложением. Каталог `database/` должен быть доступен процессу на чтение; для ручного редактора карточек ему также нужна постоянная запись в корень проекта.

Self-hosted deployment может использовать ручной редактор карточек при осознанном включении `ENABLE_MANUAL_CARD_EDIT=true` и задании `MANUAL_CARD_EDIT_TOKEN`. Не открывайте этот endpoint без сильного токена и проверки фактической необходимости.

## Удалённый каталог и медиа

`POKEMON_DATA_URL` — полный URL `pokemon.json`. При его задании удалённый каталог имеет приоритет над локальным. `POKEMON_DATA_TOKEN` добавляет Bearer Authorization при чтении JSON; для raw.githubusercontent.com этот токен также добавляется при загрузке изображений.

`POKEMON_ASSET_BASE_URL` — базовый URL папки `database/`, к которой приложение добавляет относительные пути вида `media/icons/0252.png`. Если он не задан, приложение пытается вывести базу из `POKEMON_DATA_URL`, удаляя завершающий `/pokemon.json`.

Внешние изображения проходят allowlist и HTTPS-проверку. Дополнительные домены задаются через `POKEMON_EXTRA_ASSET_HOSTS` (hostname, разделённые запятыми). Не добавляйте широкие или недоверенные домены без необходимости.

## Production checklist

- [ ] `PUZZLE_SECRET` задан и хранится только в server-side Environment Variables.
- [ ] `npm ci`, `npm run lint`, `npm test`, `npm run build` проходят в CI.
- [ ] Размер функций и deployment artifacts проверен на выбранном хостинге.
- [ ] В production отключены тестовый сброс и ручное файловое редактирование на serverless.
- [ ] Все локальные и внешние изображения загружаются.
- [ ] Daily API не раскрывает target ID/name до правильного ответа.
- [ ] Daily reset происходит в `00:00 Europe/Moscow`.
- [ ] Classic, Card, Description, Silhouette и Endless проверены вручную.
- [ ] Смена каталога/секрета не запланирована в середине игрового дня.
