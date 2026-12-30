# Generation VII import (#722–809)

> **Статус на 2026-12-30:** это историческая инструкция импорта поколения, а не список ещё не выполненных задач. Диапазон этого поколения уже присутствует в каноническом `database/pokemon.json`. Для текущего состояния см. [`../docs/PROJECT_STATUS.md`](../docs/PROJECT_STATUS.md) и [`../docs/DATABASE.md`](../docs/DATABASE.md). Не запускайте sync повторно без конкретной причины и проверки diff.

This update adds the 88 base-species entries from Alola / Generation VII to Pokedle.

## Prerequisites

Apply the Generation VI patch first and complete its import. The catalogue must contain all National Pokédex entries #001–721 with the correct generation assignments.

## Import

From the project root, run:

```bash
npm run database:sync-gen7
```

The importer fetches technical data, type slots, abilities, dimensions, sprites, official artwork, and evolution-chain metadata from PokéAPI. Russian and English display names, DESCRIPTION clues, and habitat tags come from `database/generation-7-content.json`.

Generation VII cards are not automatically assigned. New entries receive null TCG card fields and remain outside CARD mode until cards are assigned manually. Existing records and manually assigned cards are preserved.

The sync script uses the project's JSON response cache and retries transient API failures. Image downloads require a live connection. If the run is interrupted, run the command again; cached responses make it resumable.

## Verify

```bash
npm run database:validate
npm run database:verify-gen7
npm test
```

Expected catalogue size after import: **809**. Expected generation coverage: **151 / 100 / 135 / 107 / 156 / 72 / 88**.

## Editorial policy

Technical species data and evolution chains: PokéAPI. Bilingual display names follow the names supplied for this project. DESCRIPTION clues are original Pokedle paraphrases of recognizable Pokédex facts, not verbatim game text. Only base National-Dex species are imported; alternate forms are not separate entries.
