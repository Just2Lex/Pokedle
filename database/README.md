# Pokémon database

> Актуальный подробный справочник: [`../docs/DATABASE.md`](../docs/DATABASE.md). Этот файл оставлен как точка входа для разработчиков, работающих непосредственно в `database/`.

## Канонический каталог

Единственный источник записей приложения — `database/pokemon.json`. В архиве на 2026-12-30 каталог содержит **1 025 базовых видов National Dex #0001–1025**, поколения I–IX.

`data/pokemon.json` и `pokemon-game-data/data/pokemon.json` — устаревшие копии. Не используйте их для добавления и редактирования новых записей.

## DESCRIPTION

`quote.ru` и `quote.en` — оригинальные короткие фактические подсказки Pokedle. Они должны описывать реальные узнаваемые особенности Pokémon. Это не обязательно дословные цитаты из игр или официальных Pokédex entries.

## CARD

`assets.card` содержит прямую ссылку на изображение реальной Pokémon TCG-карты или локальный путь. CARD выбирает только записи с заполненным `assets.card`. Текущий пул — **493 вида поколений I–IV**; для поколений V–IX карты пока не назначены.

## Синхронизация поколений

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

Подробности импорта, источники данных и prerequisites находятся в `GENERATION-2-PREP.md` … `GENERATION-9-PREP.md`. Скрипты синхронизации сохраняют существующие записи и назначенные вручную карточки; они используют кэш JSON-ответов в `.sync-cache/json`.

## Проверки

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

`--assets` проверяет наличие локальных файлов, но не скачивает и не проверяет внешние URL. `verify-gen2` … `verify-gen9` проверяют полноту соответствующего диапазона National Dex и наличие curated двуязычных подсказок. `verify-gen1` проверяет 151 запись Gen I и их двуязычные фактические подсказки; для строгой проверки Dex-диапазона Gen I используй `node scripts/validate-data.mjs --strict-generation=1`.

## Ручные карточки

Добавьте нужные строки в `database/manual-card-links.json`, затем выполните:

```bash
npm run database:import-manual-cards
```

Владелец проекта должен выбирать только реальные изображения TCG. Не подменяйте карточки обычными спрайтами или artwork.
