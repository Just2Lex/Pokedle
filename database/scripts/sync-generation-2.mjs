import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databaseRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = path.join(databaseRoot, "pokemon.json");
let existing;
try {
  existing = JSON.parse(await readFile(catalogPath, "utf8"));
} catch {
  throw new Error("Could not read database/pokemon.json. Restore the current Generation I catalogue before importing Generation II.");
}
const dexIds = new Set(existing.map((entry) => entry.nationalDex));
const missingGen1 = Array.from({ length: 151 }, (_, index) => index + 1).filter((id) => !dexIds.has(id));
if (missingGen1.length) {
  throw new Error(`Generation II import requires the complete existing Generation I catalogue. Missing IDs: ${missingGen1.slice(0, 20).join(", ")}`);
}

process.env.POKEMON_SYNC_START = "152";
process.env.POKEMON_SYNC_END = "251";
process.env.POKEMON_SYNC_GENERATIONS = "2";
// Cards are managed by the project owner in Settings. Never auto-assign cards during Gen II sync.
process.env.POKEMON_SYNC_SKIP_CARDS = "true";
process.env.POKEMON_SYNC_STRICT_EVOLUTIONS = "true";
// PokéAPI occasionally responds slowly on the large species/evolution dataset.
// Successful JSON responses are cached so rerunning this command resumes quickly.
process.env.POKEMON_SYNC_TIMEOUT_MS ||= "60000";
process.env.POKEMON_SYNC_RETRIES ||= "5";
process.env.POKEMON_SYNC_CACHE_TTL_MS ||= String(30 * 24 * 60 * 60 * 1000);
process.env.POKEMON_SYNC_ALLOW_STALE_CACHE ||= "true";
await import("./sync-pokemon.mjs");
