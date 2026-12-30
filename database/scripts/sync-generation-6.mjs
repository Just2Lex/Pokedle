import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databaseRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = path.join(databaseRoot, "pokemon.json");
let existing;
try {
  existing = JSON.parse(await readFile(catalogPath, "utf8"));
} catch {
  throw new Error("Could not read database/pokemon.json. Restore the complete Generation I–V catalogue before importing Generation VI.");
}

if (!Array.isArray(existing)) {
  throw new Error("database/pokemon.json must contain a Pokémon array.");
}

const dexIds = new Set(existing.map((entry) => entry.nationalDex));
const missingPreviousGenerations = Array.from({ length: 649 }, (_, index) => index + 1)
  .filter((id) => !dexIds.has(id));
if (missingPreviousGenerations.length) {
  throw new Error(`Generation VI import requires the complete existing #001–649 catalogue. Missing IDs: ${missingPreviousGenerations.slice(0, 20).join(", ")}`);
}

const generationRanges = [
  { generation: 1, start: 1, end: 151 },
  { generation: 2, start: 152, end: 251 },
  { generation: 3, start: 252, end: 386 },
  { generation: 4, start: 387, end: 493 },
  { generation: 5, start: 494, end: 649 },
];
const wrongGenerationEntries = existing.filter((entry) => {
  const expected = generationRanges.find((range) => entry.nationalDex >= range.start && entry.nationalDex <= range.end);
  return expected && entry.generation !== expected.generation;
});
if (wrongGenerationEntries.length) {
  throw new Error(`Existing #001–649 catalogue has ${wrongGenerationEntries.length} entries with inconsistent generation values. Fix the previous catalogue before importing Gen VI.`);
}

process.env.POKEMON_SYNC_START = "650";
process.env.POKEMON_SYNC_END = "721";
process.env.POKEMON_SYNC_GENERATIONS = "6";
// Generation VI TCG scans are assigned manually by the project owner.
process.env.POKEMON_SYNC_SKIP_CARDS = "true";
process.env.POKEMON_SYNC_STRICT_EVOLUTIONS = "true";
process.env.POKEMON_SYNC_TIMEOUT_MS ||= "60000";
process.env.POKEMON_SYNC_RETRIES ||= "5";
process.env.POKEMON_SYNC_CACHE_TTL_MS ||= String(30 * 24 * 60 * 60 * 1000);
process.env.POKEMON_SYNC_ALLOW_STALE_CACHE ||= "true";

console.log("Starting Generation VI import (#650–721). Existing Gen I–V entries and manually assigned cards will be preserved.");
await import("./sync-pokemon.mjs");
