# Generation V integration (#494–649)

> **Статус на 2026-12-30:** это историческая инструкция импорта поколения, а не список ещё не выполненных задач. Диапазон этого поколения уже присутствует в каноническом `database/pokemon.json`. Для текущего состояния см. [`../docs/PROJECT_STATUS.md`](../docs/PROJECT_STATUS.md) и [`../docs/DATABASE.md`](../docs/DATABASE.md). Не запускайте sync повторно без конкретной причины и проверки diff.

Generation V adds 156 base species to the canonical `database/pokemon.json` catalogue. The editorial file `database/generation-5-content.json` contains the project-supplied Russian names, canonical English names and species slugs, curated Pokedle habitat classifications, and original bilingual factual clues for National Dex #0494–0649.

## Import

Run this from the project root after Generation I–IV are present:

```powershell
npm run database:sync-gen5
```

The importer:

- requires a complete and generation-consistent #001–493 catalogue;
- fetches the #494–649 technical Pokédex and species data from PokéAPI;
- downloads icon, official artwork, and silhouette source files into `database/media/`;
- calculates evolution stage and shared evolution-line IDs from PokéAPI evolution chains;
- imports only the 156 base species, not alternate forms such as Basculin stripes, Darmanitan Zen Mode, Therian formes, Kyurem fusions, Keldeo Resolute Form, or Meloetta Pirouette Form;
- preserves all existing records and manually assigned TCG cards;
- skips TCGdex lookups and creates all new records with `assets.card: null`, `assets.tcgCardId: null`, and `assets.cardSource: null`.

The synchronizer uses the existing 30-day JSON cache in `database/.sync-cache/json`, allows stale cached JSON where available, and retries transient API failures. Image downloads require a live connection. A failed strict evolution-chain request stops the import before writing the catalogue; re-run the command when PokéAPI is reachable.

## Verify

```powershell
npm run database:validate
npm run database:verify-gen5
npm run database:verify-gen4
npm run database:verify-gen3
npm run database:verify-gen2
npm run database:verify-gen1
npm run database:validate -- --assets
npm test
```

Expected catalogue size after import: **649**. Generation coverage: **151 / 100 / 135 / 107 / 156**. The 156 Generation V records remain excluded from CARD mode until cards are assigned manually.

## Data sources and editorial policy

- Technical data, species identifiers, type slots, abilities, colors, measurements, sprites, and evolution chains: [PokéAPI](https://pokeapi.co/).
- Russian and English names: the project-provided Generation V list.
- DESCRIPTION: original Pokedle paraphrases of recognizable Pokédex facts, not verbatim quotations from game text.

Only base species are imported. Alternate forms remain forms of the corresponding National Dex species and are not separate catalogue entries.
