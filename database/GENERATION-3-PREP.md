# Generation III integration (#252–386)

> **Статус на 2026-12-30:** это историческая инструкция импорта поколения, а не список ещё не выполненных задач. Диапазон этого поколения уже присутствует в каноническом `database/pokemon.json`. Для текущего состояния см. [`../docs/PROJECT_STATUS.md`](../docs/PROJECT_STATUS.md) и [`../docs/DATABASE.md`](../docs/DATABASE.md). Не запускайте sync повторно без конкретной причины и проверки diff.

This project uses `database/pokemon.json` as the canonical catalogue. Generation III is imported by merging National Dex #252–386 into the existing #001–251 catalogue.

## Content

`generation-3-content.json` contains exactly 135 curated bilingual factual clues and Russian/English names. It is editor-owned content and is never replaced with PokéAPI flavor text.

## Import

Run from the project root on a machine with access to PokéAPI:

```powershell
npm run database:sync-gen3
```

The importer:
- requires all #001–251 entries to exist and have the correct generation markers;
- checks PokéAPI IDs, generation and species slugs against the curated editorial file;
- downloads icon and official artwork where available;
- derives types, abilities, Pokédex color, habitat, height and weight from PokéAPI;
- resolves evolution-chain stages and shared line IDs, including cross-generation family members;
- merges only #252–386 and preserves all previous entries and manually assigned TCG card URLs;
- leaves Gen III card fields null so the project owner can add cards manually.

The shared sync engine has a 60-second default JSON timeout, retries temporary network errors, caches successful JSON responses under `database/.sync-cache/json`, and can use stale cached responses after a network interruption.

## Verification

```powershell
npm run database:validate
npm run database:verify-gen1
npm run database:verify-gen2
npm run database:verify-gen3
```

Expected catalogue size after import: 386. Generation coverage: 151 / 100 / 135. CARD mode continues to select only Pokémon with an assigned card image.
