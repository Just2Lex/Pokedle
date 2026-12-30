# Generation IV integration (#387–493)

> **Статус на 2026-12-30:** это историческая инструкция импорта поколения, а не список ещё не выполненных задач. Диапазон этого поколения уже присутствует в каноническом `database/pokemon.json`. Для текущего состояния см. [`../docs/PROJECT_STATUS.md`](../docs/PROJECT_STATUS.md) и [`../docs/DATABASE.md`](../docs/DATABASE.md). Не запускайте sync повторно без конкретной причины и проверки diff.

Generation IV adds 107 base species to the canonical `database/pokemon.json` catalogue. The editorial file `database/generation-4-content.json` contains the official Russian Cyrillic names, English names, canonical PokéAPI species slugs, curated Pokedle habitat classifications, and bilingual factual clues for National Dex #0387–0493. PokéAPI does not currently provide habitat values for these species, so Pokedle assigns each one to an existing supported habitat category rather than filling the filter with `unknown`.

## Import

Run this from the project root after Generation I–III are present:

```powershell
npm run database:sync-gen4
```

The importer:

- requires a complete and generation-consistent #001–386 catalogue;
- fetches the #387–493 technical Pokédex and species data from PokéAPI;
- downloads icon, official artwork, and silhouette source files into `database/media/`;
- calculates evolution stage and shared evolution-line IDs from PokéAPI evolution chains, including cross-generation lines;
- merges only #387–493 and any related evolution metadata, preserving existing records and manually assigned TCG cards;
- skips TCGdex lookups and creates all new records with `assets.card: null`, `assets.tcgCardId: null`, and `assets.cardSource: null`.

The synchronizer uses the existing 30-day JSON cache in `database/.sync-cache/json`, allows stale cached JSON where available, and retries transient API failures. Image downloads require a live connection. A failed strict evolution-chain request stops the import before writing the catalogue; re-run the command when PokéAPI is reachable.

## Verify

```powershell
npm run database:validate
npm run database:verify-gen4
npm run database:verify-gen3
npm run database:verify-gen2
npm run database:verify-gen1
npm run database:validate -- --assets
npm test
```

Expected catalogue size after import: **493**. Generation coverage: **151 / 100 / 135 / 107**. Existing TCG cards are preserved; the 107 Generation IV records remain excluded from CARD mode until cards are assigned manually.

## Data sources and editorial policy

- Technical data, species identifiers, type slots, abilities, habitats, colors, measurements, sprites, and evolution chains: [PokéAPI](https://pokeapi.co/).
- Russian localized species names: [Bulbapedia — List of Russian Pokémon names](https://bulbapedia.bulbagarden.net/wiki/Russian_Pok%C3%A9mon_names).
- English species names and National Dex range: the project-provided #387–493 list.
- DESCRIPTION: original Pokedle paraphrases of recognizable Pokédex facts, not verbatim quotations from game text.

Only base species are imported. Alternate forms (such as Rotom appliances, Wormadam cloaks, Giratina Origin Forme, Shaymin Sky Forme, and Arceus type forms) are not separate catalogue entries.
