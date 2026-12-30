import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databaseRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = path.join(databaseRoot, "pokemon.json");
let existing;
try {
  existing = JSON.parse(await readFile(catalogPath, "utf8"));
} catch {
  throw new Error("Could not read database/pokemon.json. Restore the complete Generation I–VII catalogue before importing Generation VIII.");
}

if (!Array.isArray(existing)) {
  throw new Error("database/pokemon.json must contain a Pokémon array.");
}

const dexIds = new Set(existing.map((entry) => entry.nationalDex));
const missingPreviousGenerations = Array.from({ length: 809 }, (_, index) => index + 1)
  .filter((id) => !dexIds.has(id));
if (missingPreviousGenerations.length) {
  throw new Error(`Generation VIII import requires the complete existing #001–809 catalogue. Missing IDs: ${missingPreviousGenerations.slice(0, 20).join(", ")}`);
}

const generationRanges = [
  { generation: 1, start: 1, end: 151 },
  { generation: 2, start: 152, end: 251 },
  { generation: 3, start: 252, end: 386 },
  { generation: 4, start: 387, end: 493 },
  { generation: 5, start: 494, end: 649 },
  { generation: 6, start: 650, end: 721 },
  { generation: 7, start: 722, end: 809 },
];
const wrongGenerationEntries = existing.filter((entry) => {
  const expected = generationRanges.find((range) => entry.nationalDex >= range.start && entry.nationalDex <= range.end);
  return expected && entry.generation !== expected.generation;
});
if (wrongGenerationEntries.length) {
  throw new Error(`Existing #001–809 catalogue has ${wrongGenerationEntries.length} entries with inconsistent generation values. Fix the previous catalogue before importing Gen VIII.`);
}

process.env.POKEMON_SYNC_START = "810";
process.env.POKEMON_SYNC_END = "905";
process.env.POKEMON_SYNC_GENERATIONS = "8";
// Generation VIII TCG scans are assigned manually by the project owner.
process.env.POKEMON_SYNC_SKIP_CARDS = "true";
process.env.POKEMON_SYNC_STRICT_EVOLUTIONS = "true";
process.env.POKEMON_SYNC_TIMEOUT_MS ||= "60000";
process.env.POKEMON_SYNC_RETRIES ||= "5";
process.env.POKEMON_SYNC_CACHE_TTL_MS ||= String(30 * 24 * 60 * 60 * 1000);
process.env.POKEMON_SYNC_ALLOW_STALE_CACHE ||= "true";

console.log("Starting Generation VIII import (#810–905). Existing Gen I–VII entries and manually assigned cards will be preserved.");
await import("./sync-pokemon.mjs");
