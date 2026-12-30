import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databaseRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = path.join(databaseRoot, "pokemon.json");
let existing;
try {
  existing = JSON.parse(await readFile(catalogPath, "utf8"));
} catch {
  throw new Error("Could not read database/pokemon.json. Restore the current Generation I + II catalogue before importing Generation III.");
}

if (!Array.isArray(existing)) {
  throw new Error("database/pokemon.json must contain a Pokémon array.");
}

const dexIds = new Set(existing.map((entry) => entry.nationalDex));
const missingPreviousGenerations = Array.from({ length: 251 }, (_, index) => index + 1)
  .filter((id) => !dexIds.has(id));
if (missingPreviousGenerations.length) {
  throw new Error(`Generation III import requires the complete existing #001–251 catalogue. Missing IDs: ${missingPreviousGenerations.slice(0, 20).join(", ")}`);
}

const wrongGenerationEntries = existing.filter((entry) => {
  if (entry.nationalDex >= 1 && entry.nationalDex <= 151) return entry.generation !== 1;
  if (entry.nationalDex >= 152 && entry.nationalDex <= 251) return entry.generation !== 2;
  return true;
});
if (wrongGenerationEntries.length) {
  throw new Error(`Existing #001–251 catalogue has ${wrongGenerationEntries.length} entries with inconsistent generation values. Fix the previous catalogue before importing Gen III.`);
}

process.env.POKEMON_SYNC_START = "252";
process.env.POKEMON_SYNC_END = "386";
process.env.POKEMON_SYNC_GENERATIONS = "3";
// All Gen III TCG scans are supplied manually by the project owner.
process.env.POKEMON_SYNC_SKIP_CARDS = "true";
process.env.POKEMON_SYNC_STRICT_EVOLUTIONS = "true";
process.env.POKEMON_SYNC_TIMEOUT_MS ||= "60000";
process.env.POKEMON_SYNC_RETRIES ||= "5";
process.env.POKEMON_SYNC_CACHE_TTL_MS ||= String(30 * 24 * 60 * 60 * 1000);
process.env.POKEMON_SYNC_ALLOW_STALE_CACHE ||= "true";

console.log("Starting Generation III import (#252–386). Existing Gen I + II entries and manually assigned cards will be preserved.");
await import("./sync-pokemon.mjs");
