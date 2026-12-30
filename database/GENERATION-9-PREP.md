# Generation IX import (#906–1025)

> **Статус на 2026-12-30:** это историческая инструкция импорта поколения, а не список ещё не выполненных задач. Диапазон этого поколения уже присутствует в каноническом `database/pokemon.json`. Для текущего состояния см. [`../docs/PROJECT_STATUS.md`](../docs/PROJECT_STATUS.md) и [`../docs/DATABASE.md`](../docs/DATABASE.md). Не запускайте sync повторно без конкретной причины и проверки diff.

1. Extract the patch into the project root and overwrite the included files.
2. Ensure the database already contains the complete National Pokédex #001–905 catalogue.
3. Run `npm run database:sync-gen9` to import the 120 Generation IX entries.
4. Run `npm run database:validate` and `npm run database:verify-gen9`.
5. Run `npm test`.

The import preserves existing entries and manually assigned TCG cards. Generation IX card scans are not assigned automatically; CARD mode will include these Pokémon only after cards are added manually.

The editorial file includes the supplied Russian and English names, bilingual DESCRIPTION clues, and supported Pokedle habitat classifications. Pokémon stats, types, evolution data, and media are populated by the existing synchronization process.
