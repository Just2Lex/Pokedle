# Каталог Pokémon и медиа

## Канонический источник

**Единственный канонический каталог:** `database/pokemon.json`.

Не использовать для добавления/обновления записей:
- `data/pokemon.json` — устаревшая копия (20 записей в аудированном архиве);
- `pokemon-game-data/data/pokemon.json` — legacy-пакет/копия (20 записей в аудированном архиве).

Вспомогательные справочники: `database/types.json`, `database/habitats.json`, `database/colors.json`. Схема: `database/schema/pokemon.schema.json`. TypeScript-модель: `src/types/pokemon.ts`.

## Состав каталога на 2026-12-30

| Поколение | Dex range | Количество | Карточки |
|---|---:|---:|---:|
| I | 1–151 | 151 | 151 |
| II | 152–251 | 100 | 100 |
| III | 252–386 | 135 | 135 |
| IV | 387–493 | 107 | 107 |
| V | 494–649 | 156 | 0 |
| VI | 650–721 | 72 | 0 |
| VII | 722–809 | 88 | 0 |
| VIII | 810–905 | 96 | 0 |
| IX | 906–1025 | 120 | 0 |
| **Итого** | **1–1025** | **1 025** | **493** |

Это состояние конкретного каталога, а не фиксированный лимит приложения. Код и валидатор рассчитаны на поколения I–IX.

## Схема записи

Обязательные поля `PokemonEntry`:

| Поле | Значение |
|---|---|
| `id` | Четырёхзначная строка, должна совпадать с `nationalDex` |
| `nationalDex` | Номер National Pokédex |
| `slug` | Уникальный технический slug вида |
| `name.ru`, `name.en` | Русское и английское отображаемые имена |
| `type1`, `type2` | Основной тип и дополнительный тип или `null` |
| `habitat` | Классификация среды обитания из справочника |
| `colors` | Непустой массив цветов из справочника |
| `evolutionStage` | Положительная целая стадия эволюции |
| `evolutionLineId` | Идентификатор эволюционной линии |
| `heightM`, `weightKg` | Положительные числа в метрах и килограммах |
| `generation` | Целое число 1–9 |
| `assets` | Пути/URL и метаданные медиа |
| `quote.ru`, `quote.en` | Русская и английская фактические подсказки Pokedle |

`ability` допускает строку или `null` и не обязательна для текущего интерфейса. `quote.source` — необязательные provenance-метаданные; для текущих curated clue используются `provider: "Pokedle"`, `type: "curated-factual-clue"`, `status: "curated"`.

### Assets

- `assets.icon` — иконка для списков/истории.
- `assets.silhouette` — исходный asset для режима Silhouette.
- `assets.artwork` — artwork для результата/решения.
- `assets.card` — прямой URL изображения TCG или локальный путь; `null`, если карточка не назначена.
- `assets.tcgCardId` — необязательный ID TCGdex; должен быть `null`, если `card` отсутствует.
- `assets.cardSource` — `Pokemon.com`, `TCGdex`, `manual` или `null`.
- `assets.cardPageUrl` — необязательная HTTPS-страница источника.

Пути локальных файлов указываются относительно `database/`, например `media/icons/0252.png`. В текущем архиве 873 записи имеют локальные icon/silhouette/artwork; Gen I и Reuniclus используют URL PokéAPI. Все 493 назначенные карточки хранятся как URL, локальных файлов карт в `database/media/cards/` нет.

## DESCRIPTION policy

`quote.ru` и `quote.en` — короткие фактические подсказки, написанные для Pokedle. Они должны описывать реальные и узнаваемые особенности Pokémon. Не выдавать их за дословные цитаты из игр или за дословный текст официальных Pokédex entries.

При выборе языка сервер сначала берёт нужную локаль, затем использует доступную альтернативную локаль. Payload содержит `clueLanguage` и `clueAvailable`. Перед отправкой сервер скрывает совпадения с русским/английским именем и slug загаданного вида.

## CARD policy и текущая полнота

Card mode использует только записи, у которых `assets.card` непустой. Сейчас это 493 Pokémon поколений I–IV. Для поколений V–IX карточки не назначены, поэтому они не могут быть целью Card, пока не появится реальное изображение.

Не добавляйте placeholder, artwork или sprite в `assets.card`: поле предназначено для настоящего изображения карты Pokémon TCG. `database/manual-card-links.json` — входной список ручного импорта/замены, а не основной каталог.

Импорт ссылок:

```bash
npm run database:import-manual-cards
```

Ручное добавление через экран настроек вызывает `POST /api/admin/card`. В development оно доступно автоматически. В production поддерживается только на self-hosted Node.js с `ENABLE_MANUAL_CARD_EDIT=true` и `MANUAL_CARD_EDIT_TOKEN`; оно отключено на Vercel и при `POKEMON_DATA_URL`.

## Синхронизация поколений

Вспомогательные файлы с редакционным контентом:

- `database/generation-2-content.json` … `database/generation-9-content.json` — имена, habitat и двуязычные clue;
- `database/scripts/sync-generation-N.mjs` — синхронизация соответствующего поколения;
- `database/GENERATION-N-PREP.md` — подготовительные/исторические инструкции импорта.

Команды:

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

Скрипты используют PokéAPI для технических данных и эволюционных цепочек, загружают медиа и сохраняют уже существующие записи и вручную назначенные карточки. Для каждого поколения перед запуском прочитайте соответствующий `GENERATION-N-PREP.md`. Синхронизация требует сетевого доступа; повторный запуск использует кэш ответов в `database/.sync-cache/json`.

## Валидация

```bash
npm run database:validate
npm run database:validate -- --assets
npm run database:verify-gen1
npm run database:verify-gen2
npm run database:verify-gen3
npm run database:verify-gen4
npm run database:verify-gen5
npm run database:verify-gen6
npm run database:verify-gen7
npm run database:verify-gen8
npm run database:verify-gen9
```

`database:validate` проверяет обязательные поля, уникальность ID/Dex, типы, habitat, цвета, двуязычные имена/clue и metadata. Флаг `--assets` дополнительно проверяет существование локальных путей медиа; внешние URL он не скачивает и не проверяет на доступность. `database:verify-genN` проверяет полноту National Dex диапазона и curated bilingual clues указанного поколения.

## Важное при изменении каталога

1. Сначала обновляйте `database/pokemon.json` и соответствующий content JSON/скрипт.
2. Сохраняйте порядок и уникальность `id`/`nationalDex`; ID — строка с ведущими нулями.
3. Не добавляйте региональные формы как отдельные базовые виды без изменения модели и явного решения владельца.
4. Сохраняйте существующие назначения TCG-карт при sync.
5. Запускайте общую проверку с `--assets` и strict-проверку поколения.
6. Обновляйте числа в `README.md` и `docs/PROJECT_STATUS.md`.
7. Планируйте изменение базы после дневного сброса: HMAC-выбор цели зависит от текущего массива/пула и изменение данных может поменять цель в уже начавшемся игровом дне.
