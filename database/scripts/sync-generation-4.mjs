import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databaseRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = path.join(databaseRoot, "pokemon.json");
let existing;
try {
  existing = JSON.parse(await readFile(catalogPath, "utf8"));
} catch {
  throw new Error("Could not read database/pokemon.json. Restore the current Generation I–III catalogue before importing Generation IV.");
}

if (!Array.isArray(existing)) {
  throw new Error("database/pokemon.json must contain a Pokémon array.");
}

const dexIds = new Set(existing.map((entry) => entry.nationalDex));
const missingPreviousGenerations = Array.from({ length: 386 }, (_, index) => index + 1)
  .filter((id) => !dexIds.has(id));
if (missingPreviousGenerations.length) {
  throw new Error(`Generation IV import requires the complete existing #001–386 catalogue. Missing IDs: ${missingPreviousGenerations.slice(0, 20).join(", ")}`);
}

const wrongGenerationEntries = existing.filter((entry) => {
  if (entry.nationalDex >= 1 && entry.nationalDex <= 151) return entry.generation !== 1;
  if (entry.nationalDex >= 152 && entry.nationalDex <= 251) return entry.generation !== 2;
  if (entry.nationalDex >= 252 && entry.nationalDex <= 386) return entry.generation !== 3;
  return false;
});
if (wrongGenerationEntries.length) {
  throw new Error(`Existing #001–386 catalogue has ${wrongGenerationEntries.length} entries with inconsistent generation values. Fix the previous catalogue before importing Gen IV.`);
}

process.env.POKEMON_SYNC_START = "387";
process.env.POKEMON_SYNC_END = "493";
process.env.POKEMON_SYNC_GENERATIONS = "4";
// All Generation IV TCG scans are supplied manually by the project owner.
process.env.POKEMON_SYNC_SKIP_CARDS = "true";
process.env.POKEMON_SYNC_STRICT_EVOLUTIONS = "true";
process.env.POKEMON_SYNC_TIMEOUT_MS ||= "60000";
process.env.POKEMON_SYNC_RETRIES ||= "5";
process.env.POKEMON_SYNC_CACHE_TTL_MS ||= String(30 * 24 * 60 * 60 * 1000);
process.env.POKEMON_SYNC_ALLOW_STALE_CACHE ||= "true";

console.log("Starting Generation IV import (#387–493). Existing Gen I–III entries and manually assigned cards will be preserved.");
await import("./sync-pokemon.mjs");
