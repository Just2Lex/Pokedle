# Инструкции для работы с Pokedle

## Источники истины

1. **Исходный код текущей ветки** — источник истины о том, что реально реализовано.
2. `database/pokemon.json` — единственный канонический каталог Pokémon.
3. `database/schema/pokemon.schema.json` и `scripts/validate-data.mjs` — правила структуры и проверки каталога.
4. `docs/` — актуальное описание архитектуры, поведения и рабочих процессов.
5. `README.md` — краткая точка входа.

Файлы `data/pokemon.json` и `pokemon-game-data/data/pokemon.json` — исторические/legacy-копии. Не используй их как источник данных и не добавляй туда новые записи.

## Обязательный рабочий процесс

Перед изменением кода:
- Прочитай `docs/PROJECT_STATUS.md` и тематический документ из `docs/`.
- Проверь текущую реализацию в исходниках. Документация помогает ориентироваться, но не заменяет код.
- Для Next.js используй документацию установленной версии из `node_modules/next/dist/docs/`, если зависимости установлены. Проект использует Next.js 16; не полагайся на устаревшие API и привычки от предыдущих версий.
- Не считай функции реализованными только потому, что они описаны в старом README, подготовительном документе или комментарии.

После изменения:
- Запусти релевантные тесты и проверки данных.
- Обнови соответствующие документы в `docs/` и `README.md`, если изменилось публичное поведение, API, схема, конфигурация, команды или процесс развёртывания.
- В `docs/CHANGELOG.md` добавляй запись только о реальном изменении проекта/документации, а не о планах.
- В итоговом отчёте явно разделяй: реализовано, проверено, не проверено, известно как ограничение.

## Правила работы с каталогом

- Канонический файл: `database/pokemon.json`.
- Не редактируй legacy-копии `data/pokemon.json` и `pokemon-game-data/data/pokemon.json`.
- `id` — строка из четырёх цифр, равная `nationalDex`.
- Добавляй только базовые виды National Dex, если задача явно не требует иной модели форм.
- Для новых записей сохраняй двуязычные `name.ru` / `name.en` и фактические `quote.ru` / `quote.en`.
- DESCRIPTION — редакционная фактическая подсказка Pokedle, не выдавай её за дословную цитату из игры.
- CARD выбирает только записи с непустым `assets.card`; не назначай фиктивные/непроверенные изображения.
- Сохраняй существующие ручные назначения карточек при синхронизации поколений.
- После изменения данных запускай `npm run database:validate -- --assets` и strict-проверку затронутого поколения.

## Правила безопасности и серверной логики

- `PUZZLE_SECRET` остаётся только на сервере. Не добавляй его в `NEXT_PUBLIC_*`, клиентские компоненты или ответы API.
- Не отправляй ID/имя daily-цели клиенту до корректного решения. Проверь все новые API-ответы на утечки.
- Серверная проверка попыток и подсказок опирается на подписанные HttpOnly-cookie; не доверяй клиентскому счётчику попыток.
- Не ослабляй проверки `loadImageAsset` (HTTPS, allowlist хостов, redirect host, размер и MIME) без явного анализа безопасности.
- Не добавляй файловую запись в production/serverless-пути без постоянного хранилища. На Vercel ручное редактирование карточек отключено.
- Сохраняй Node.js runtime для Route Handlers, использующих `node:crypto`, `node:fs`, `node:zlib` или Sharp.
- Не включай `ENABLE_TEST_RESET=true` на публичном production без осознанной необходимости.

## Проверки

Базовые команды:

```bash
npm ci
npm run lint
npm test
npm run database:validate
npm run database:validate -- --assets
npm run build
```

Для поколения N:

```bash
npm run database:verify-genN
```

`npm run lint` — это `tsc --noEmit`, а не ESLint.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by the project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
