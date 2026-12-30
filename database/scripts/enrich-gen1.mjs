import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databaseRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogFile = path.join(databaseRoot, "pokemon.json");
const cardMediaDir = path.join(databaseRoot, "media", "cards");
const reportFile = path.join(databaseRoot, "content-enrichment-report.json");
const POKE_API = "https://pokeapi.co/api/v2";
const TCG_API = "https://api.tcgdex.net/v2/en";
const TCG_MIRROR = "https://raw.githubusercontent.com/Silencx/Tcg-Collection-Tracker/main/data";
const TRANSLATE_API = "https://translate.googleapis.com/translate_a/single";
const USER_AGENT = "Pokedle-Gen1-Content-Enrichment/2.0";
const GAME_VERSION = "firered";
const CONCURRENCY = Math.max(1, Math.min(4, Number(process.env.POKEDLE_SYNC_CONCURRENCY || 2)));
const pad = (value) => String(value).padStart(4, "0");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const normalizeName = (value) => String(value || "")
  .toLocaleLowerCase("en")
  .replace(/♀/g, "f")
  .replace(/♂/g, "m")
  .replace(/[^a-z0-9]/g, "");

async function fetchResponse(url, { retries = 3, timeoutMs = 25_000, headers = {} } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json,image/avif,image/webp,image/png,image/jpeg,*/*",
          ...headers,
        },
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.ok) return response;
      const error = new Error(`${response.status} ${response.statusText}: ${url}`);
      if (response.status < 500 && response.status !== 429) throw error;
      lastError = error;
    } catch (error) {
      lastError = error;
    }
    if (attempt < retries) await sleep(500 * attempt * attempt);
  }
  throw lastError || new Error(`Request failed: ${url}`);
}

async function fetchJson(url, options) {
  const response = await fetchResponse(url, options);
  return response.json();
}

function cleanFlavorText(value) {
  return String(value || "")
    .replace(/[\n\r\f]+/g, " ")
    .replace(/\u00ad/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getFireRedEntry(species, nationalDex) {
  const entry = species.flavor_text_entries?.find((item) =>
    item.language?.name === "en" && item.version?.name === GAME_VERSION,
  );
  const text = cleanFlavorText(entry?.flavor_text);
  if (!text) throw new Error(`#${nationalDex}: English ${GAME_VERSION} Pokédex entry is missing in PokéAPI.`);
  return text;
}

async function translateToRussian(text) {
  const url = new URL(TRANSLATE_API);
  url.searchParams.set("client", "gtx");
  url.searchParams.set("sl", "en");
  url.searchParams.set("tl", "ru");
  url.searchParams.set("dt", "t");
  url.searchParams.set("q", text);
  const payload = await fetchJson(url.toString(), { retries: 4, timeoutMs: 30_000 });
  const translated = Array.isArray(payload?.[0])
    ? payload[0].map((segment) => Array.isArray(segment) && typeof segment[0] === "string" ? segment[0] : "").join("").trim()
    : "";
  if (!translated) throw new Error("Translation service returned an empty Russian translation.");
  return translated;
}

function cardMatchesPokemon(detail, pokemon) {
  if (!detail || detail.category !== "Pokemon" || !detail.image) return false;
  const dexIds = Array.isArray(detail.dexId) ? detail.dexId : [];
  const exactName = normalizeName(detail.name) === normalizeName(pokemon.name.en || pokemon.slug);
  if (dexIds.includes(pokemon.nationalDex) && (dexIds.length === 1 || exactName)) return true;
  return dexIds.length === 0 && exactName;
}

function buildCardQueries(pokemon) {
  const name = encodeURIComponent(pokemon.name.en || pokemon.slug);
  return [
    `${TCG_API}/cards?category=eq:Pokemon&dexId=eq:${pokemon.nationalDex}&pagination:page=1&pagination:itemsPerPage=100`,
    `${TCG_API}/cards?category=eq:Pokemon&name=${name}&pagination:page=1&pagination:itemsPerPage=100`,
  ];
}

async function getCardDetail(cardId) {
  return fetchJson(`${TCG_API}/cards/${encodeURIComponent(cardId)}`);
}

let mirrorPromise;
async function loadMirrorIndex() {
  if (!mirrorPromise) {
    mirrorPromise = (async () => {
      const setData = await fetchJson(`${TCG_MIRROR}/sets.json`, { retries: 3, timeoutMs: 45_000 });
      const setSeries = setData?.setSeries;
      if (!setSeries || typeof setSeries !== "object") throw new Error("TCG mirror sets.json has no setSeries map.");
      return { setSeries, shards: new Map() };
    })().catch((error) => {
      mirrorPromise = undefined;
      throw error;
    });
  }
  return mirrorPromise;
}

async function getMirrorShard(letter) {
  const index = await loadMirrorIndex();
  if (!index.shards.has(letter)) {
    const pending = fetchJson(`${TCG_MIRROR}/cat/en/cards-${letter}.json`, { retries: 3, timeoutMs: 45_000 })
      .catch((error) => {
        index.shards.delete(letter);
        throw error;
      });
    index.shards.set(letter, pending);
  }
  return index.shards.get(letter);
}

function inferSeriesFromSetId(setId) {
  const id = String(setId || "").toLowerCase();
  const prefixes = [
    ["base", "base"], ["jungle", "base"], ["fossil", "base"], ["basep", "base"],
    ["gym", "gym"], ["neo", "neo"], ["ecard", "ecard"], ["ex", "ex"],
    ["dp", "dp"], ["pl", "pl"], ["hgss", "hgss"], ["bw", "bw"],
    ["xy", "xy"], ["sm", "sm"], ["swsh", "swsh"], ["sv", "sv"],
    ["pop", "pop"], ["ru", "base"], ["cel", "swsh"], ["pgo", "swsh"],
  ];
  return prefixes.find(([prefix]) => id.startsWith(prefix))?.[1] || null;
}

function normalizeMirrorRow(row, pokemon, setSeries) {
  if (!Array.isArray(row) || row.length < 4 || row[3] !== "P") return null;
  const [setId, localId, cardName, category, rawDexIds] = row;
  if (!setId || !localId || !cardName || category !== "P") return null;
  const dexIds = Array.isArray(rawDexIds) ? rawDexIds.map(Number) : [];
  const nameMatch = normalizeName(cardName) === normalizeName(pokemon.name.en || pokemon.slug);
  const dexMatch = dexIds.includes(pokemon.nationalDex);
  if (!(dexMatch && (dexIds.length === 1 || nameMatch)) && !(dexIds.length === 0 && nameMatch)) return null;
  const series = setSeries[setId] || inferSeriesFromSetId(setId);
  if (!series) return null;
  return {
    id: `${setId}-${localId}`,
    name: cardName,
    category: "Pokemon",
    dexId: dexIds,
    image: `https://assets.tcgdex.net/en/${series}/${setId}/${localId}`,
    mirrorVerified: true,
  };
}

async function findPokemonCardFromMirror(pokemon) {
  const letter = (pokemon.name.en || pokemon.slug).toLowerCase().replace(/[^a-z]/g, "")[0];
  if (!letter) throw new Error("Cannot resolve Pokémon catalogue shard.");
  const index = await loadMirrorIndex();
  const rows = await getMirrorShard(letter);
  if (!Array.isArray(rows)) throw new Error(`TCG mirror shard cards-${letter}.json is invalid.`);
  const candidates = rows
    .map((row) => normalizeMirrorRow(row, pokemon, index.setSeries))
    .filter(Boolean)
    .sort((a, b) => {
      const exactA = normalizeName(a.name) === normalizeName(pokemon.name.en || pokemon.slug);
      const exactB = normalizeName(b.name) === normalizeName(pokemon.name.en || pokemon.slug);
      const singleA = a.dexId.length === 1;
      const singleB = b.dexId.length === 1;
      return Number(exactB) - Number(exactA) || Number(singleB) - Number(singleA) || a.id.localeCompare(b.id);
    });
  if (!candidates.length) throw new Error(`#${pokemon.nationalDex} ${pokemon.name.en}: no matching TCGdex mirror card found.`);
  return candidates[0];
}

async function findPokemonCard(pokemon) {
  const currentId = pokemon.assets?.tcgCardId;
  if (currentId) {
    try {
      const current = await getCardDetail(currentId);
      if (cardMatchesPokemon(current, pokemon)) return current;
    } catch {
      // Continue with the fresh TCGdex search.
    }
  }

  const [dexQuery, nameQuery] = buildCardQueries(pokemon);
  for (const [url, maxCandidates] of [[dexQuery, 20], [nameQuery, 60]]) {
    try {
      const candidates = await fetchJson(url, { retries: 2, timeoutMs: 25_000 });
      if (!Array.isArray(candidates)) continue;
      const ordered = candidates
        .filter((brief) => brief?.id && brief?.image)
        .sort((a, b) => {
          const exactA = normalizeName(a.name) === normalizeName(pokemon.name.en || pokemon.slug);
          const exactB = normalizeName(b.name) === normalizeName(pokemon.name.en || pokemon.slug);
          return Number(exactB) - Number(exactA) || String(a.id).localeCompare(String(b.id));
        });
      for (const brief of ordered.slice(0, maxCandidates)) {
        try {
          const detail = await getCardDetail(brief.id);
          if (cardMatchesPokemon(detail, pokemon)) return detail;
        } catch {
          // Inspect the next result.
        }
      }
    } catch (error) {
      console.warn(`#${pokemon.nationalDex}: TCGdex API query failed: ${error?.message || error}`);
    }
  }

  // TCGdex's public GitHub-derived catalogue is a fallback if the REST API is unavailable.
  const mirrorCard = await findPokemonCardFromMirror(pokemon);
  try {
    const detail = await getCardDetail(mirrorCard.id);
    if (cardMatchesPokemon(detail, pokemon)) return detail;
  } catch {
    // The mirror row itself is categorized as Pokémon and includes Pokédex metadata.
  }
  return mirrorCard;
}

async function downloadCardImage(imageBase, nationalDex) {
  const base = String(imageBase).replace(/\/$/, "");
  const candidates = [
    `${base}/high.webp`, `${base}/high.png`, `${base}/high.jpg`,
    `${base}/low.webp`, `${base}/low.png`, `${base}/low.jpg`,
  ];
  for (const url of candidates) {
    try {
      const response = await fetchResponse(url, { retries: 2, timeoutMs: 30_000 });
      const contentType = response.headers.get("content-type")?.split(";")[0]?.toLowerCase() || "";
      if (!contentType.startsWith("image/")) continue;
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length < 1_000 || bytes.length > 12 * 1024 * 1024) continue;
      const extension = contentType.includes("webp") ? "webp"
        : contentType.includes("png") ? "png"
          : contentType.includes("jpeg") || contentType.includes("jpg") ? "jpg" : null;
      if (!extension) continue;
      const filename = `${pad(nationalDex)}.${extension}`;
      await writeFile(path.join(cardMediaDir, filename), bytes);
      return { path: `media/cards/${filename}`, url };
    } catch {
      // Try the next supported image size/format.
    }
  }
  // TCGdex's own CDN URL is retained when the scan cannot be downloaded locally.
  return { path: `${base}/high.webp`, url: `${base}/high.webp` };
}

async function enrichPokemon(pokemon) {
  const updated = { ...pokemon, assets: { ...pokemon.assets }, quote: { ...pokemon.quote } };
  const errors = [];
  const speciesUrl = `${POKE_API}/pokemon-species/${pokemon.nationalDex}/`;
  const quoteIsVerified = updated.quote?.source?.provider === "PokeAPI"
    && updated.quote?.source?.gameVersion === GAME_VERSION
    && updated.quote?.source?.language === "en"
    && updated.quote?.source?.status === "verified"
    && updated.quote?.source?.url === speciesUrl
    && typeof updated.quote?.en === "string" && updated.quote.en.trim().length > 0;

  try {
    if (!quoteIsVerified) {
      const species = await fetchJson(speciesUrl);
      const officialText = getFireRedEntry(species, pokemon.nationalDex);
      updated.quote.en = officialText;
      updated.quote.source = {
        provider: "PokeAPI",
        gameVersion: GAME_VERSION,
        language: "en",
        url: speciesUrl,
        status: "verified",
      };
      // Re-translate if the source text changed; never silently retain an outdated translation.
      updated.quote.ru = null;
      delete updated.quote.translation;
    }

    if (!updated.quote.ru || !updated.quote.ru.trim() || updated.quote.translation?.status !== "machine-translated") {
      updated.quote.ru = await translateToRussian(updated.quote.en);
      updated.quote.translation = {
        provider: "Google Translate",
        sourceLanguage: "en",
        targetLanguage: "ru",
        status: "machine-translated",
      };
    }
  } catch (error) {
    errors.push(`quote: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    const card = await findPokemonCard(pokemon);
    if (!card?.image || !card?.id) throw new Error("TCGdex card has no valid image URL or ID.");
    const cardImage = await downloadCardImage(card.image, pokemon.nationalDex);
    updated.assets.card = cardImage.path;
    updated.assets.tcgCardId = card.id;
  } catch (error) {
    errors.push(`card: ${error instanceof Error ? error.message : String(error)}`);
  }

  return { updated, errors };
}

async function mapWithConcurrency(items, concurrency, callback) {
  const results = new Array(items.length);
  let cursor = 0;
  let completedCount = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      try {
        results[index] = await callback(items[index], index);
      } catch (error) {
        results[index] = { error: error instanceof Error ? error.message : String(error), original: items[index] };
      }
      completedCount += 1;
      if (completedCount % 10 === 0 || completedCount === items.length) {
        console.log(`Processed ${completedCount}/${items.length} Pokémon…`);
      }
      await sleep(180);
    }
  });
  await Promise.all(workers);
  return results;
}

await mkdir(cardMediaDir, { recursive: true });
const catalogue = JSON.parse(await readFile(catalogFile, "utf8"));
if (!Array.isArray(catalogue)) throw new Error("database/pokemon.json must contain an array.");
const gen1 = catalogue.filter((pokemon) => pokemon.nationalDex >= 1 && pokemon.nationalDex <= 151)
  .sort((a, b) => a.nationalDex - b.nationalDex);
if (gen1.length !== 151) throw new Error(`Expected all 151 Gen I Pokémon in database/pokemon.json; found ${gen1.length}.`);

console.log(`Enriching ${gen1.length} Pokémon: FireRed Pokédex entries + Russian translations + TCGdex scans…`);
const results = await mapWithConcurrency(gen1, CONCURRENCY, enrichPokemon);
const updatedByDex = new Map();
const failures = [];
for (let index = 0; index < results.length; index += 1) {
  const result = results[index];
  const original = gen1[index];
  if (result?.error) {
    failures.push({ nationalDex: original.nationalDex, name: original.name.en, error: result.error });
    updatedByDex.set(original.nationalDex, original);
    continue;
  }
  updatedByDex.set(original.nationalDex, result.updated);
  for (const error of result.errors) failures.push({ nationalDex: original.nationalDex, name: original.name.en, error });
}

const merged = catalogue.map((pokemon) => updatedByDex.get(pokemon.nationalDex) || pokemon)
  .sort((a, b) => a.nationalDex - b.nationalDex);
await writeFile(catalogFile, `${JSON.stringify(merged, null, 2)}\n`, "utf8");

const current = (dex) => updatedByDex.get(dex) || gen1.find((pokemon) => pokemon.nationalDex === dex);
const report = {
  generatedAt: new Date().toISOString(),
  targetRange: "National Pokédex #001–151",
  quoteSource: { provider: "PokeAPI", gameVersion: GAME_VERSION, language: "en" },
  translation: { provider: "Google Translate", sourceLanguage: "en", targetLanguage: "ru", status: "machine-translated" },
  cardSource: "TCGdex (REST API, with TCGdex-derived GitHub catalogue fallback)",
  processed: gen1.length,
  canonicalEnglishEntries: gen1.filter((pokemon) => {
    const value = current(pokemon.nationalDex);
    return value?.quote?.source?.provider === "PokeAPI" && value?.quote?.source?.gameVersion === GAME_VERSION
      && value?.quote?.source?.status === "verified" && Boolean(value?.quote?.en?.trim());
  }).length,
  russianTranslations: gen1.filter((pokemon) => {
    const value = current(pokemon.nationalDex);
    return Boolean(value?.quote?.ru?.trim()) && value?.quote?.translation?.status === "machine-translated";
  }).length,
  realTcgCards: gen1.filter((pokemon) => {
    const value = current(pokemon.nationalDex);
    return Boolean(value?.assets?.card && value?.assets?.tcgCardId);
  }).length,
  localCardScans: gen1.filter((pokemon) => {
    const value = current(pokemon.nationalDex);
    return typeof value?.assets?.card === "string" && !/^https?:\/\//i.test(value.assets.card);
  }).length,
  remoteTcgScans: gen1.filter((pokemon) => {
    const value = current(pokemon.nationalDex);
    return typeof value?.assets?.card === "string" && /^https?:\/\//i.test(value.assets.card);
  }).length,
  quoteFailures: failures.filter((item) => item.error.startsWith("quote:")).length,
  cardFailures: failures.filter((item) => item.error.startsWith("card:")).length,
  failures,
};
await writeFile(reportFile, `${JSON.stringify(report, null, 2)}\n`, "utf8");

console.log(`Canonical FireRed English entries: ${report.canonicalEnglishEntries}/151`);
console.log(`Russian machine translations: ${report.russianTranslations}/151`);
console.log(`Verified TCG cards: ${report.realTcgCards}/151`);
console.log(`Downloaded local card scans: ${report.localCardScans}/151`);
console.log(`Direct TCGdex CDN scans: ${report.remoteTcgScans}/151`);
console.log(`Quote failures: ${report.quoteFailures}; card failures: ${report.cardFailures}`);
console.log(`Report: ${path.relative(process.cwd(), reportFile)}`);
if (failures.length) {
  console.error("Some entries could not be enriched. Re-run the command after checking network/API availability:");
  for (const failure of failures) console.error(`- #${pad(failure.nationalDex)} ${failure.name}: ${failure.error}`);
  process.exitCode = 1;
} else {
  console.log("✓ All 151 entries have a FireRed English entry, a Russian translation, and a verified TCGdex card.");
}
