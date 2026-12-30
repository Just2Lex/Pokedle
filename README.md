# Pokedle

**Pokedle** — браузерная Pokémon-викторина на Next.js. В проекте есть четыре ежедневных режима, бесконечные раунды, двуязычный интерфейс и каталог базовых видов Pokémon поколений I–IX.

> **Актуальное состояние репозитория:** 30 декабря 2026 года. Каталог `database/pokemon.json` содержит 1 025 записей National Dex #0001–1025. Не ориентируйтесь на старые описания в истории проекта или в устаревших копиях базы.

## Возможности

- **Classic** — сравнение характеристик: типы, среда обитания, цвета, стадия эволюции, рост, вес и поколение.
- **Card** — угадывание по настоящему изображению Pokémon TCG. В пуле сейчас 493 покемона с назначенными карточками.
- **Description** — угадывание по короткой редакционной фактической подсказке Pokedle на русском или английском языке. Это не дословная цитата из игры.
- **Silhouette** — распознавание силуэта: сервер отдаёт постепенно расширяемый фрагмент изображения.
- **Endless** — бесконечные раунды с четырьмя новыми целями; следующий раунд открывается после завершения всех четырёх режимов.
- Русский и английский интерфейсы.
- Ежедневный сброс в `00:00` `Europe/Moscow`.
- Локальное сохранение прогресса, статистики и настроек через `localStorage`; подписанные HttpOnly-cookie используются сервером для проверки попыток.
- Экспорт и импорт сохранения, история результатов и копирование результата для публикации.

Подробности: [режимы](docs/GAME_MODES.md), [архитектура](docs/ARCHITECTURE.md), [API](docs/API.md).

## Технологии

- Next.js `16.5.0` (App Router, Route Handlers)
- React `19.3.1`
- TypeScript `5.9.3` (версия из lock-файла)
- Node.js `>=20.9.0`
- Sharp `0.35.6` для серверной обработки силуэтов
- Lucide React, Tailwind CSS 4 / PostCSS

Точные версии зависимостей фиксирует `package-lock.json`. Устанавливайте зависимости через `npm ci`.

## Быстрый запуск

Требуется Node.js `>=20.9.0` и npm.

```bash
npm ci
```

Создайте `.env.local` в корне проекта. Для локального запуска можно оставить `PUZZLE_SECRET` пустым: в development используется локальный fallback-секрет.

```bash
npm run dev
```

Откройте <http://localhost:3000>.

### Проверки

```bash
npm run lint
npm test
npm run database:validate
npm run database:validate -- --assets
npm run build
```

`npm run lint` запускает `tsc --noEmit`. `npm test` запускает Node test runner через `tsx`. Проверки каталога не требуют установки npm-зависимостей, остальные команды — требуют.

## Структура репозитория

```text
.
├── src/
│   ├── app/                 # Next.js App Router, страницы и API Route Handlers
│   ├── components/          # GameApp и UI-экраны
│   ├── config/              # игровые режимы и общая конфигурация
│   ├── lib/                 # ежедневные задания, сессии, каталог, логика, изображения
│   └── types/               # TypeScript-модели
├── database/
│   ├── pokemon.json         # ЕДИНЫЙ КАНОНИЧЕСКИЙ каталог
│   ├── schema/              # JSON Schema
│   ├── media/               # локальные иконки, силуэты, artwork
│   ├── generation-*-content.json
│   └── scripts/             # синхронизация поколений и импорт карточек
├── public/                  # публичные статические файлы интерфейса
├── tests/                   # unit-тесты и проверки контента
├── scripts/                 # валидация и обслуживание данных
├── docs/                    # актуальная техническая документация
├── package.json
└── next.config.ts
```

`data/pokemon.json` и `pokemon-game-data/data/pokemon.json` — устаревшие совместимые/исторические копии. **Не добавляйте и не редактируйте записи там.** Источник истины — только `database/pokemon.json`. Подробнее: [DATABASE.md](docs/DATABASE.md).

## Каталог Pokémon — текущее состояние

Снимок `database/pokemon.json` в этом репозитории:

| Поколение | National Dex | Записей | Карточек TCG |
|---|---:|---:|---:|
| I | #0001–0151 | 151 | 151 |
| II | #0152–0251 | 100 | 100 |
| III | #0252–0386 | 135 | 135 |
| IV | #0387–0493 | 107 | 107 |
| V | #0494–0649 | 156 | 0 |
| VI | #0650–0721 | 72 | 0 |
| VII | #0722–0809 | 88 | 0 |
| VIII | #0810–0905 | 96 | 0 |
| IX | #0906–1025 | 120 | 0 |
| **Всего** | **#0001–1025** | **1 025** | **493** |

У всех 1 025 записей есть двуязычные имена и русская/английская фактическая подсказка. В Classic, Description и Silhouette используется весь каталог. Card и соответствующий выбор цели используют только записи с непустым `assets.card`.

Эти числа являются снимком конкретной версии каталога и должны обновляться при изменении `database/pokemon.json`. Подробности и правила добавления: [DATABASE.md](docs/DATABASE.md).

## Переменные окружения

Скопируйте `.env.example` в `.env.local`.

| Переменная | Назначение |
|---|---|
| `PUZZLE_SECRET` | Обязательный production-секрет HMAC, не менее 24 символов. Используйте случайное значение, например `openssl rand -hex 32`. |
| `POKEMON_DATA_URL` | Необязательный URL удалённого JSON-каталога. Если задан, он имеет приоритет над локальным `database/pokemon.json`. |
| `POKEMON_DATA_TOKEN` | Необязательный Bearer-токен для приватного удалённого каталога; для raw.githubusercontent.com также используется при загрузке изображений. |
| `POKEMON_ASSET_BASE_URL` | Необязательный базовый URL папки `database/` для относительных путей медиа, если каталог вынесен наружу. |
| `POKEMON_EXTRA_ASSET_HOSTS` | Дополнительные HTTPS-хосты изображений, через запятую. |
| `ENABLE_TEST_RESET` | Разрешает тестовый сброс серверной сессии в production. По умолчанию выключено; не включайте на публичном сайте без необходимости. |
| `ENABLE_MANUAL_CARD_EDIT` | Разрешает запись карточки в локальный JSON на self-hosted Node.js. Не поддерживается на Vercel и с `POKEMON_DATA_URL`. |
| `MANUAL_CARD_EDIT_TOKEN` | Секрет для production-редактирования карточек на поддерживаемом self-hosted сервере. |
| `PARTIAL_TYPES` | Включает частичные совпадения типов в Classic; значение по умолчанию — `true`. |

Никогда не коммитьте `.env.local`, `PUZZLE_SECRET`, GitHub-токены или `MANUAL_CARD_EDIT_TOKEN`.

Полный справочник: [DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Разработка базы данных

Синхронизация поколений:

```bash
npm run database:sync-gen2
npm run database:sync-gen3
npm run database:sync-gen4
npm run database:sync-gen5
npm run database:sync-gen6
npm run database:sync-gen7
npm run database:sync-gen8
npm run database:sync-gen9
```

Команды синхронизации обращаются к PokéAPI и используют кэш JSON-ответов в `database/.sync-cache/json`. Синхронизация сохраняет уже существующие записи и назначенные карточки. Перед запуском конкретного скрипта прочитайте соответствующий `database/GENERATION-N-PREP.md`.

Проверка:

```bash
npm run database:validate
npm run database:validate -- --assets
npm run database:verify-gen1
npm run database:verify-gen2
# ... аналогично verify-gen3 ... verify-gen9
npm test
```

Импорт ручных ссылок на карточки:

```bash
npm run database:import-manual-cards
```

Полная инструкция: [DEVELOPMENT.md](docs/DEVELOPMENT.md) и [DATABASE.md](docs/DATABASE.md).

## Развёртывание

Проект требует Node.js runtime и серверные Route Handlers; это не статический экспорт. Vercel поддерживает используемую архитектуру Next.js. При публикации задайте `PUZZLE_SECRET` в Production Environment Variables. `ENABLE_MANUAL_CARD_EDIT` на Vercel не работает, поскольку приложение не должно записывать данные в локальную файловую систему serverless-инстанса.

Пошаговая инструкция и ограничения: [DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Документация для разработки и AI-агентов

Начинайте работу с [AGENTS.md](AGENTS.md), затем сверяйтесь с [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md). Документация описывает реализацию, подтверждённую исходным кодом в репозитории на дату аудита. Если код меняется, обновляйте соответствующие документы в том же изменении.

- [Архитектура](docs/ARCHITECTURE.md)
- [Игровые режимы](docs/GAME_MODES.md)
- [База Pokémon](docs/DATABASE.md)
- [API](docs/API.md)
- [Ежедневные задания и сессии](docs/DAILY_PUZZLES.md)
- [Развёртывание](docs/DEPLOYMENT.md)
- [Разработка и тестирование](docs/DEVELOPMENT.md)
- [Журнал документации](docs/CHANGELOG.md)

## Правовой статус

Pokedle — неофициальный фанатский проект. Он не связан с Nintendo, Game Freak, The Pokémon Company или Creatures Inc. Pokémon и связанные названия/изображения принадлежат соответствующим правообладателям. Перед коммерческим использованием необходимо самостоятельно проверить права на используемые товарные знаки, тексты и изображения.
