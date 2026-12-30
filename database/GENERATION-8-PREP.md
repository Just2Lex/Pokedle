# Generation VIII import (#810–905)

1. Extract the patch into the project root and overwrite the included files.
2. Run `npm run database:sync-gen8` to import the 96 Generation VIII entries.
3. Run `npm run database:validate` and `npm run database:verify-gen8`.
4. Run `npm test`.

The import requires the complete existing National Pokédex #001–809 catalogue. It preserves existing entries and manually assigned TCG cards. Generation VIII card scans are not assigned automatically; CARD mode will include these Pokémon only after cards are added manually.

The new editorial file includes the supplied Russian and English names, bilingual DESCRIPTION clues, and supported Pokedle habitat classifications. Pokémon stats, types, evolution data, and media are populated by the existing synchronization process.
