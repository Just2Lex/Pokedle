process.env.POKEMON_SYNC_START = "906";
process.env.POKEMON_SYNC_END = "1025";
process.env.POKEMON_SYNC_GENERATIONS = "9";
// Generation IX TCG scans are assigned manually by the project owner.
process.env.POKEMON_SYNC_SKIP_CARDS = "true";
process.env.POKEMON_SYNC_STRICT_EVOLUTIONS = "true";
process.env.POKEMON_SYNC_TIMEOUT_MS ||= "60000";
process.env.POKEMON_SYNC_RETRIES ||= "5";
process.env.POKEMON_SYNC_CACHE_TTL_MS ||= String(30 * 24 * 60 * 60 * 1000);
process.env.POKEMON_SYNC_ALLOW_STALE_CACHE ||= "true";

console.log("Starting Generation IX import (#906–1025). Existing Gen I–VIII entries and manually assigned cards will be preserved.");
await import("./sync-pokemon.mjs");
