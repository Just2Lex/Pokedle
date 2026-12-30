# Разработка и тестирование

## Среда

- Node.js `>=20.9.0` (в проекте зафиксированы Next.js 16.5.0 и React 19.3.1).
- npm и `package-lock.json`.
- Для полноценной разработки и тестов установите зависимости через `npm ci`.

## Команды проекта

| Команда | Назначение |
|---|---|
| `npm run dev` | Локальный Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Запуск production build |
| `npm run lint` | TypeScript check (`tsc --noEmit`), не ESLint |
| `npm test` | Node test runner через `tsx --test tests/*.test.ts` |
| `npm run database:validate` | Валидация канонического каталога |
| `npm run database:validate -- --assets` | Валидация каталога и существования локальных файлов медиа |
| `npm run database:verify-genN` | Строгая проверка полноты поколения N |
| `npm run database:sync-genN` | Синхронизация поколения N из PokéAPI и content JSON |
| `npm run database:import-manual-cards` | Импорт ссылок из `database/manual-card-links.json` |
| `npm run database:cleanup-legacy` | Удаление только безопасно распознаваемых legacy scaffold-копий |

Доступны `sync-gen2` … `sync-gen9` и `verify-gen1` … `verify-gen9`. `database:verify-gen1` запускает `--strict-facts`; остальные verify проверяют соответствующий National Dex диапазон и curated двуязычные clue.

## Локальный запуск

```bash
npm ci
cp .env.example .env.local
npm run dev
```

PowerShell:

```powershell
Copy-Item .env.example .env.local
npm run dev
```

В development `PUZZLE_SECRET` можно оставить пустым: код использует локальный fallback. Не переносите этот fallback в production.

## Тесты

Текущие тестовые файлы:

- `tests/game-calendar.test.ts` — дата/сброс по часовому поясу;
- `tests/game-logic.test.ts` — сравнение характеристик Classic;
- `tests/pokemon-filter.test.ts` — фильтры вариантов;
- `tests/silhouette-geometry.test.ts` — геометрия раскрытия силуэта;
- `tests/silhouette-image.test.ts` — преобразование изображений силуэта;
- `tests/generation-3-content.test.ts` … `generation-9-content.test.ts` — контент поколений III–IX.

Запуск:

```bash
npm test
npm run lint
npm run build
```

Перед merge/deploy желательно запускать все три команды, а также `npm run database:validate -- --assets`. Тесты контента проверяют локальные curated content JSON, но не подтверждают доступность внешних URL изображений.

## Работа с базой

Подробные правила схемы, полей, медиа, поколений и карточек см. в [DATABASE.md](DATABASE.md). Перед запуском sync прочитайте `database/GENERATION-N-PREP.md` соответствующего поколения.

После изменения данных:

```bash
npm run database:validate -- --assets
npm run database:verify-genN
npm test
```

Синхронизация использует PokéAPI и кэш `database/.sync-cache/json`; доступ к сети нужен для отсутствующих в кэше ответов и загрузки медиа. Не удаляйте кэш в середине незавершённой синхронизации, если рассчитываете на возобновление.

## Стиль изменений

- Сохраняйте текущие имена режимов: `classic`, `card`, `description`, `silhouette`.
- Для API валидируйте тело/параметры на сервере и корректно возвращайте HTTP status.
- Любой новый Node.js/Sharp API route должен оставаться на `runtime = "nodejs"`.
- Не переносите секреты в клиентский bundle.
- Не доверяйте счётчикам попыток от клиента; сервер должен проверять signed cookie.
- Не добавляйте запись в файловую систему для serverless окружения.
- Сохраняйте `database/pokemon.json` единственным каноническим каталогом.
- Обновляйте `docs/` и `README.md` вместе с изменением публичного поведения.

## Проверка после изменения

В итоговом описании изменений указывайте:

1. Какие файлы изменены.
2. Что фактически реализовано.
3. Какие команды тестирования запускались и их результат.
4. Что не проверялось (например, browser E2E, живые внешние URL, deployment).
5. Какие известные ограничения остались.
