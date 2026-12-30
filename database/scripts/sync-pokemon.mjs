import { readFile, writeFile, mkdir, copyFile, stat, rename, unlink } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databaseRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mediaRoot = path.join(databaseRoot, "media");
const START = Number(process.env.POKEMON_SYNC_START || 1);
const END = Number(process.env.POKEMON_SYNC_END || 1025);
if (!Number.isInteger(START) || !Number.isInteger(END) || START < 1 || END < START) {
  throw new Error("POKEMON_SYNC_START and POKEMON_SYNC_END must be positive integers, with END >= START.");
}
// Generation filtering is opt-in. By default, the full National Pokédex range is imported.
const GENERATIONS = process.env.POKEMON_SYNC_GENERATIONS
  ? new Set(process.env.POKEMON_SYNC_GENERATIONS.split(",").map((value) => Number(value.trim())).filter(Number.isInteger))
  : null;
const existingByDex = new Map();
try {
  const known = JSON.parse(await readFile(path.join(databaseRoot, "pokemon.json"), "utf8"));
  for (const pokemon of known) existingByDex.set(pokemon.nationalDex, pokemon);
} catch { /* The initial import starts with an empty catalogue. */ }
const knownRussianNames = new Map([...existingByDex.values()].map((pokemon) => [pokemon.slug, pokemon.name.ru]));
const editorialContentByDex = new Map();
const editorialGenerationRanges = [
  { generation: 2, start: 152, end: 251, file: "generation-2-content.json" },
  { generation: 3, start: 252, end: 386, file: "generation-3-content.json" },
  { generation: 4, start: 387, end: 493, file: "generation-4-content.json" },
  { generation: 5, start: 494, end: 649, file: "generation-5-content.json" },
  { generation: 6, start: 650, end: 721, file: "generation-6-content.json" },
  { generation: 7, start: 722, end: 809, file: "generation-7-content.json" },
  { generation: 8, start: 810, end: 905, file: "generation-8-content.json" },
  { generation: 9, start: 906, end: 1025, file: "generation-9-content.json" },
];

for (const definition of editorialGenerationRanges) {
  const editorialEntries = JSON.parse(await readFile(path.join(databaseRoot, definition.file), "utf8"));
  const expectedCount = definition.end - definition.start + 1;
  if (!Array.isArray(editorialEntries) || editorialEntries.length !== expectedCount) {
    throw new Error(`${definition.file} must contain exactly ${expectedCount} entries (#${definition.start}–${definition.end}).`);
  }

  for (const item of editorialEntries) {
    if (!Number.isInteger(item.nationalDex)
      || item.nationalDex < definition.start
      || item.nationalDex > definition.end
      || editorialContentByDex.has(item.nationalDex)) {
      throw new Error(`Invalid or duplicate Generation ${definition.generation} content entry: ${item.nationalDex}`);
    }
    if (!item.slug || !item.nameRu || !item.nameEn || !item.quote?.ru?.trim() || !item.quote?.en?.trim()) {
      throw new Error(`Incomplete Generation ${definition.generation} editorial content for #${item.nationalDex}.`);
    }
    if ((definition.generation >= 4 && definition.generation <= 9) && !item.habitat) {
      throw new Error(`Generation ${definition.generation} habitat is missing for #${item.nationalDex}.`);
    }
    if (item.quote?.source?.provider !== "Pokedle"
      || item.quote?.source?.type !== "curated-factual-clue"
      || item.quote?.source?.status !== "curated") {
      throw new Error(`Invalid factual-clue metadata for #${item.nationalDex}.`);
    }
    editorialContentByDex.set(item.nationalDex, { ...item, generation: definition.generation });
  }

  for (let nationalDex = definition.start; nationalDex <= definition.end; nationalDex += 1) {
    if (!editorialContentByDex.has(nationalDex)) {
      throw new Error(`Missing Generation ${definition.generation} content for #${nationalDex}.`);
    }
  }
}
const skipCards = process.env.POKEMON_SYNC_SKIP_CARDS === "true";
const strictEvolutionSync = process.env.POKEMON_SYNC_STRICT_EVOLUTIONS === "true";

const romanGenerations = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9 };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const requestTimeoutMs = Math.max(10_000, Number(process.env.POKEMON_SYNC_TIMEOUT_MS || 60_000));
const requestRetries = Math.max(0, Math.min(8, Number(process.env.POKEMON_SYNC_RETRIES || 5)));
const cacheTtlMs = Math.max(0, Number(process.env.POKEMON_SYNC_CACHE_TTL_MS || 30 * 24 * 60 * 60 * 1000));
const allowStaleCache = process.env.POKEMON_SYNC_ALLOW_STALE_CACHE !== "false";
const cacheRoot = path.join(databaseRoot, ".sync-cache", "json");
const cacheFileFor = (url) => path.join(cacheRoot, `${createHash("sha256").update(url).digest("hex")}.json`);

async function readCachedJson(url) {
  const file = cacheFileFor(url);
  try {
    const [raw, fileInfo] = await Promise.all([readFile(file, "utf8"), stat(file)]);
    const payload = JSON.parse(raw);
    return { data: payload.data, ageMs: Date.now() - fileInfo.mtimeMs };
  } catch {
    return null;
  }
}

async function writeCachedJson(url, data) {
  const file = cacheFileFor(url);
  await mkdir(cacheRoot, { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify({ fetchedAt: new Date().toISOString(), data }));
  await rename(temporary, file);
}

function retryAfterMs(response, fallbackMs) {
  const value = response?.headers?.get("retry-after");
  if (!value) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(fallbackMs, Math.min(60_000, seconds * 1000));
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(fallbackMs, Math.min(60_000, date - Date.now())) : fallbackMs;
}

async function fetchJson(url) {
  const cached = await readCachedJson(url);
  if (cached && cached.ageMs <= cacheTtlMs) return cached.data;

  let lastError;
  for (let attempt = 0; attempt <= requestRetries; attempt += 1) {
    let response;
    try {
      response = await fetch(url, {
        headers: { "User-Agent": "Pokedle-Pokemon-Database-Sync/2.1", "Accept": "application/json" },
        signal: AbortSignal.timeout(requestTimeoutMs),
      });
      if (!response.ok) {
        const error = new Error(`${response.status} ${response.statusText}: ${url}`);
        error.status = response.status;
        error.retryAfterMs = retryAfterMs(response, Math.min(30_000, 1_000 * (2 ** attempt)));
        if (response.status !== 429 && response.status < 500) throw error;
        throw error;
      }
      const data = await response.json();
      await writeCachedJson(url, data);
      return data;
    } catch (error) {
      lastError = error;
      const status = Number(error?.status || 0);
      const retryable = !status || status === 429 || status >= 500 || error?.name === "TimeoutError" || error?.name === "AbortError";
      if (!retryable || attempt >= requestRetries) break;
      const delay = Math.max(
        Number(error?.retryAfterMs || 0),
        Math.min(30_000, 1_000 * (2 ** attempt)) + Math.floor(Math.random() * 350),
      );
      console.warn(`PokéAPI request ${attempt + 1}/${requestRetries + 1} failed (${error?.name || "request error"}); retrying in ${(delay / 1000).toFixed(1)}s: ${url}`);
      await sleep(delay);
    }
  }

  if (cached && allowStaleCache) {
    console.warn(`Using cached response after network failure (${Math.round(cached.ageMs / 86_400_000)} days old): ${url}`);
    return cached.data;
  }
  throw new Error(`PokéAPI request failed after ${requestRetries + 1} attempts: ${url}. Last error: ${lastError?.message || lastError}`);
}

async function downloadImage(url, file) {
  if (!url) return false;
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "Pokedle-Pokemon-Database-Sync/2.0" },
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return false;
    const type = response.headers.get("content-type")?.split(";")[0] || "";
    if (!type.startsWith("image/")) return false;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 1024 || bytes.length > 10 * 1024 * 1024) return false;
    await writeFile(file, bytes);
    return true;
  } catch {
    return false;
  }
}

const pad = (value) => String(value).padStart(4, "0");
const normalizeName = (value) => String(value || "").toLocaleLowerCase("en").replace(/[^a-z0-9]/g, "");

async function downloadRealTcgCard(pokemonName, nationalDex) {
  try {
    const results = await fetchJson(`https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(pokemonName)}`);
    if (!Array.isArray(results)) return null;
    const exactMatches = results.filter((item) => normalizeName(item.name) === normalizeName(pokemonName) && item.id && item.image);

    for (const brief of exactMatches.slice(0, 8)) {
      const detail = await fetchJson(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(brief.id)}`);
      if (detail.category !== "Pokemon" || normalizeName(detail.name) !== normalizeName(pokemonName) || !detail.image) continue;

      const imageBase = String(detail.image).replace(/\/$/, "");
      for (const extension of ["webp", "png"]) {
        const filename = `${pad(nationalDex)}.${extension}`;
        const destination = path.join(mediaRoot, "cards", filename);
        if (await downloadImage(`${imageBase}/high.${extension}`, destination)) {
          return { path: `media/cards/${filename}`, cardId: detail.id };
        }
      }
    }
  } catch (error) {
    console.warn(`TCGdex lookup failed for ${pokemonName}; no card will be assigned.`, error?.message || error);
  }
  return null;
}

for (const folder of ["icons", "silhouettes", "cards", "artwork"]) {
  await mkdir(path.join(mediaRoot, folder), { recursive: true });
}

console.log(`PokéAPI sync settings: timeout ${Math.round(requestTimeoutMs / 1000)}s, ${requestRetries} retries, ${Math.round(cacheTtlMs / 86_400_000)}-day cache.`);
console.log(`JSON response cache: ${path.relative(databaseRoot, cacheRoot)} (keeps successful requests for resumable sync).`);
const pokemonList = await fetchJson(`https://pokeapi.co/api/v2/pokemon?limit=${END - START + 1}&offset=${START - 1}`);
const summaries = pokemonList.results.filter((item) => {
  const id = Number(item.url.match(/pokemon\/(\d+)\//)?.[1]);
  return id >= START && id <= END;
});
if (summaries.length !== END - START + 1) {
  throw new Error(`PokéAPI returned ${summaries.length} Pokémon for requested range #${START}–#${END}; expected ${END - START + 1}. No catalogue file has been written.`);
}
const rawEntries = [];
let completed = 0;

for (const item of summaries) {
  const pokemon = await fetchJson(item.url);
  const species = await fetchJson(pokemon.species.url);
  const generationKey = species.generation.name.match(/generation-(\w+)/)?.[1] || "i";
  const generation = romanGenerations[generationKey] || 9;
  if (GENERATIONS && !GENERATIONS.has(generation)) continue;
  const expectedDexGeneration = pokemon.id >= 152 && pokemon.id <= 251
    ? 2
    : pokemon.id >= 252 && pokemon.id <= 386
      ? 3
      : pokemon.id >= 387 && pokemon.id <= 493
        ? 4
        : pokemon.id >= 494 && pokemon.id <= 649
          ? 5
          : pokemon.id >= 650 && pokemon.id <= 721
            ? 6
            : pokemon.id >= 722 && pokemon.id <= 809
              ? 7
              : null;
  if (expectedDexGeneration !== null && generation !== expectedDexGeneration) {
    throw new Error(`PokéAPI marked #${pokemon.id} (${pokemon.name}) as generation ${generation}, expected Generation ${expectedDexGeneration}. No catalogue file has been written.`);
  }

  const cleanFlavor = (text) => text?.replace(/[\n\f]/g, " ").replace(/\s+/g, " ").trim();
  const enFlavor = cleanFlavor(species.flavor_text_entries?.find((entry) => entry.language.name === "en")?.flavor_text);
  const ruFlavor = cleanFlavor(species.flavor_text_entries?.find((entry) => entry.language.name === "ru")?.flavor_text);
  const speciesRussianName = species.names?.find((entry) => entry.language?.name === "ru")?.name;
  // PokéAPI's /pokemon endpoint may return a form-specific name (e.g. "deoxys-normal"),
  // while /pokemon-species returns the canonical National-Dex species ("deoxys").
  // Editorial content is keyed to the canonical species, not an individual form.
  const speciesSlug = species.name;
  const id = pad(pokemon.id);
  const editorial = editorialContentByDex.get(pokemon.id) || null;
  if ((generation >= 2 && generation <= 7) && (!editorial || editorial.slug !== speciesSlug)) {
    throw new Error(`PokéAPI species mismatch at #${pokemon.id}: expected ${editorial?.slug || `a curated Gen ${generation} entry`}, received species ${speciesSlug} (form ${pokemon.name}).`);
  }
  const name = speciesSlug;

  const iconPath = path.join(mediaRoot, "icons", `${id}.png`);
  const artworkPath = path.join(mediaRoot, "artwork", `${id}.png`);
  const silhouettePath = path.join(mediaRoot, "silhouettes", `${id}.png`);
  const spriteUrl = pokemon.sprites?.front_default;
  const officialArtUrl = pokemon.sprites?.other?.["official-artwork"]?.front_default || spriteUrl;

  let hasArtwork = await downloadImage(officialArtUrl, artworkPath);
  if (!hasArtwork && spriteUrl) hasArtwork = await downloadImage(spriteUrl, artworkPath);
  let hasIcon = await downloadImage(spriteUrl, iconPath);
  if (!hasIcon && hasArtwork) {
    await copyFile(artworkPath, iconPath);
    hasIcon = true;
  }
  if (!hasArtwork) {
    console.warn(`No artwork downloaded for ${name}; remote PokeAPI fallback will be used.`);
  }
  if (hasArtwork) await copyFile(artworkPath, silhouettePath);

  const realCard = skipCards ? null : await downloadRealTcgCard(name, pokemon.id);
  const existing = existingByDex.get(pokemon.id);
  const firstAbility = pokemon.abilities?.find((ability) => !ability.is_hidden)?.ability?.name ?? null;
  const colors = species.color?.name ? [species.color.name] : ["unknown"];
  rawEntries.push({
    id,
    nationalDex: pokemon.id,
    slug: name,
    name: {
      ru: knownRussianNames.get(name) || editorial?.nameRu || speciesRussianName || name[0].toUpperCase() + name.slice(1),
      en: editorial?.nameEn || name[0].toUpperCase() + name.slice(1),
    },
    type1: pokemon.types?.find((type) => type.slot === 1)?.type?.name || "unknown",
    type2: pokemon.types?.find((type) => type.slot === 2)?.type?.name || null,
    // Later-generation habitats are curated per generation when PokéAPI does not provide them.
    habitat: editorial?.habitat || species.habitat?.name || "unknown",
    colors,
    evolutionStage: 1,
    evolutionLineId: name,
    heightM: pokemon.height / 10,
    weightKg: pokemon.weight / 10,
    generation,
    ability: firstAbility,
    assets: {
      icon: hasIcon ? `media/icons/${id}.png` : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemon.id}.png`,
      silhouette: hasArtwork ? `media/silhouettes/${id}.png` : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.id}.png`,
      artwork: hasArtwork ? `media/artwork/${id}.png` : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.id}.png`,
      // Preserve a previously assigned card image (including manually selected Pokemon.com scans).
      card: existing?.assets?.card || realCard?.path || null,
      tcgCardId: existing?.assets?.card ? (existing.assets.tcgCardId ?? null) : (realCard?.cardId || null),
      cardSource: existing?.assets?.card ? (existing.assets.cardSource || "manual") : (realCard ? "TCGdex" : null),
      cardPageUrl: existing?.assets?.cardPageUrl || null,
    },
    quote: editorial?.quote || (existing?.quote?.source?.provider === "Pokedle" && existing?.quote?.source?.type === "curated-factual-clue" ? existing.quote : {
      ru: ruFlavor || "",
      en: enFlavor || "",
    }),
    _evolutionChainUrl: species.evolution_chain?.url || null,
  });

  completed += 1;
  console.log(`Downloaded data and local media for ${completed}/${summaries.length}: #${id} ${name}`);
  // Stay below public API rate limits. Cached responses make retries/resumes inexpensive.
  await sleep(250);
}

// Resolve evolutionary depth and shared line IDs from the official species evolution-chain graph.
const evolutionMetadataByDex = new Map();
const evolutionSyncErrors = [];
const chainUrls = [...new Set(rawEntries.map((entry) => entry._evolutionChainUrl).filter(Boolean))];
for (const chainUrl of chainUrls) {
  try {
    const response = await fetchJson(chainUrl);
    const rootSlug = response.chain.species.name;
    const visit = (node, stage) => {
      const speciesId = Number(node.species.url.match(/pokemon-species\/(\d+)\//)?.[1]);
      if (Number.isInteger(speciesId)) {
        evolutionMetadataByDex.set(speciesId, { evolutionStage: stage, evolutionLineId: `${rootSlug}-line` });
      }
      for (const child of node.evolves_to || []) visit(child, stage + 1);
    };
    visit(response.chain, 1);
  } catch (error) {
    evolutionSyncErrors.push(chainUrl);
    console.warn(`Could not resolve evolution chain ${chainUrl}; keeping fallback stages.`, error?.message || error);
  }
  await sleep(200);
}
if (strictEvolutionSync && evolutionSyncErrors.length) {
  throw new Error(`Could not resolve ${evolutionSyncErrors.length} evolution chains. Catalogue was not written; retry the generation sync when PokéAPI is reachable.`);
}
for (const entry of rawEntries) delete entry._evolutionChainUrl;

// Merge the selected range/generations into the existing catalogue. A partial sync must never
// remove entries outside its selection.
const mergedByDex = new Map(existingByDex);
for (const entry of rawEntries) {
  const previous = existingByDex.get(entry.nationalDex);
  if (previous) {
    if (previous.name?.ru) entry.name.ru = previous.name.ru;
    if (!editorialContentByDex.has(entry.nationalDex) && previous.quote?.source?.provider === "Pokedle" && previous.quote?.source?.type === "curated-factual-clue") entry.quote = previous.quote;
    if (!entry.assets.card && previous.assets?.card) {
      entry.assets.card = previous.assets.card;
      entry.assets.tcgCardId = previous.assets.tcgCardId ?? null;
      entry.assets.cardSource = previous.assets.cardSource ?? "manual";
      entry.assets.cardPageUrl = previous.assets.cardPageUrl ?? null;
    }
  }
  mergedByDex.set(entry.nationalDex, entry);
}
for (const [nationalDex, evolution] of evolutionMetadataByDex) {
  const existing = mergedByDex.get(nationalDex);
  if (existing) {
    existing.evolutionStage = evolution.evolutionStage;
    existing.evolutionLineId = evolution.evolutionLineId;
  }
}
const catalogue = [...mergedByDex.values()].sort((a, b) => a.nationalDex - b.nationalDex);
await mkdir(databaseRoot, { recursive: true });
await writeFile(path.join(databaseRoot, "pokemon.json"), JSON.stringify(catalogue, null, 2) + "\n");
await writeFile(path.join(databaseRoot, "types.json"), JSON.stringify([...new Set(catalogue.flatMap((p) => [p.type1, p.type2].filter(Boolean)))].sort(), null, 2) + "\n");
await writeFile(path.join(databaseRoot, "habitats.json"), JSON.stringify([...new Set(catalogue.map((p) => p.habitat))].sort(), null, 2) + "\n");
await writeFile(path.join(databaseRoot, "colors.json"), JSON.stringify([...new Set(catalogue.flatMap((p) => p.colors))].sort(), null, 2) + "\n");

const withCards = catalogue.filter((entry) => Boolean(entry.assets.card)).length;
console.log(`\n✓ Synced ${rawEntries.length} Pokémon into /database (${catalogue.length} total after merge).`);
console.log(`✓ ${withCards} verified Pokémon TCG card scans are available; ${catalogue.length - withCards} entries have no card and will not be selected in CARD mode.`);
console.log("✓ Local media saved under database/media/{icons,silhouettes,cards,artwork}.");
console.log(skipCards
  ? "Card lookup was skipped by POKEMON_SYNC_SKIP_CARDS=true; existing card assignments were preserved and new entries remain card:null."
  : "Sources: PokéAPI for Pokédex data/artwork; TCGdex for genuine Pokémon TCG card scans.");
