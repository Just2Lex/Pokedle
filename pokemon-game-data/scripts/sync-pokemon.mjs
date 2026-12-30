import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const appRoot = path.resolve(repoRoot, "..");
const DATA_DIR = path.join(repoRoot, "data");
const ASSET_DIR = path.join(repoRoot, "assets", "pokemon");
const PUBLIC_ASSET_DIR = path.join(appRoot, "public", "data-assets", "pokemon");
const START = Number(process.env.POKEMON_SYNC_START || 1);
const END = Number(process.env.POKEMON_SYNC_END || (process.env.POKEMON_SYNC_GENERATIONS ? 1025 : 151));
const GENERATIONS = new Set((process.env.POKEMON_SYNC_GENERATIONS || "1").split(",").map((value) => Number(value.trim())));
const knownRussianNames = new Map();
try {
  const known = JSON.parse(await readFile(path.join(appRoot, "data", "pokemon.json"), "utf8"));
  for (const pokemon of known) knownRussianNames.set(pokemon.slug, pokemon.name.ru);
} catch { /* PokeAPI's localized species names remain the fallback. */ }
const romanGenerations = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9 };

const fetchJson = async (url) => {
  const response = await fetch(url, { headers: { "User-Agent": "DexDay-Pokemon-Data-Sync/1.0" } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
  return response.json();
};
const download = async (url, file) => {
  if (!url) return false;
  try {
    const response = await fetch(url, { headers: { "User-Agent": "DexDay-Pokemon-Data-Sync/1.0" } });
    if (!response.ok) return false;
    await writeFile(file, Buffer.from(await response.arrayBuffer()));
    return true;
  } catch { return false; }
};
const pad = (value) => String(value).padStart(4, "0");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getCardImage(name) {
  try {
    const list = await fetchJson(`https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(name)}`);
    const card = Array.isArray(list) ? list.find((item) => item.image) ?? list[0] : null;
    if (!card?.id) return null;
    const detail = await fetchJson(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(card.id)}`);
    if (!detail.image) return null;
    return `${detail.image}/high.png`;
  } catch { return null; }
}

const pokemonList = await fetchJson(`https://pokeapi.co/api/v2/pokemon?limit=${END}&offset=${START - 1}`);
const summaries = pokemonList.results.filter((item) => {
  const id = Number(item.url.match(/pokemon\/(\d+)\//)?.[1]);
  return id >= START && id <= END;
});
const rawEntries = [];
let completed = 0;

for (const item of summaries) {
  const pokemon = await fetchJson(item.url);
  const species = await fetchJson(pokemon.species.url);
  const generationKey = species.generation.name.match(/generation-(\w+)/)?.[1] || "i";
  const generation = romanGenerations[generationKey] || 9;
  if (!GENERATIONS.has(generation)) continue;
  const cleanFlavor = (text) => text?.replace(/[\n\f]/g, " ").replace(/\s+/g, " ").trim();
  const enFlavor = cleanFlavor(species.flavor_text_entries?.find((entry) => entry.language.name === "en")?.flavor_text);
  const ruFlavor = cleanFlavor(species.flavor_text_entries?.find((entry) => entry.language.name === "ru")?.flavor_text);
  const speciesRussianName = species.names?.find((entry) => entry.language?.name === "ru")?.name;
  const name = pokemon.name;
  const id = pad(pokemon.id);
  const folder = path.join(ASSET_DIR, id);
  await mkdir(folder, { recursive: true });
  const officialArt = pokemon.sprites?.other?.["official-artwork"]?.front_default || pokemon.sprites?.front_default;
  const iconPath = path.join(folder, "icon.png");
  let hasArt = await download(officialArt, iconPath);
  if (!hasArt && pokemon.sprites?.front_default) hasArt = await download(pokemon.sprites.front_default, iconPath);
  if (hasArt) await copyFile(iconPath, path.join(folder, "silhouette.png"));

  const cardUrl = await getCardImage(name);
  const hasCard = await download(cardUrl, path.join(folder, "card.png"));
  if (!hasCard && hasArt) await copyFile(iconPath, path.join(folder, "card.png"));
  if (hasArt) {
    const publicFolder = path.join(PUBLIC_ASSET_DIR, id);
    await mkdir(publicFolder, { recursive: true });
    await copyFile(iconPath, path.join(publicFolder, "icon.png"));
    await copyFile(path.join(folder, "silhouette.png"), path.join(publicFolder, "silhouette.png"));
    await copyFile(path.join(folder, "card.png"), path.join(publicFolder, "card.png"));
  }

  const firstAbility = pokemon.abilities?.find((ability) => !ability.is_hidden)?.ability?.name ?? null;
  const colors = species.color?.name ? [species.color.name] : ["unknown"];
  rawEntries.push({
    id,
    nationalDex: pokemon.id,
    slug: name,
    name: { ru: knownRussianNames.get(name) || speciesRussianName || name[0].toUpperCase() + name.slice(1), en: name[0].toUpperCase() + name.slice(1) },
    type1: pokemon.types?.find((type) => type.slot === 1)?.type?.name || "unknown",
    type2: pokemon.types?.find((type) => type.slot === 2)?.type?.name || null,
    habitat: species.habitat?.name || "unknown",
    colors,
    evolutionStage: 1,
    evolutionLineId: name,
    heightM: pokemon.height / 10,
    weightKg: pokemon.weight / 10,
    generation,
    ability: firstAbility,
    assets: { icon: `assets/pokemon/${id}/icon.png`, silhouette: `assets/pokemon/${id}/silhouette.png`, card: `assets/pokemon/${id}/card.png` },
    quote: {
      ru: ruFlavor || enFlavor || "В записях Pokédex сохранилась заметка об этом покемоне и его особенностях.",
      en: enFlavor || "The Pokédex contains a field note about this Pokémon and its distinctive traits.",
    },
    _evolutionChainUrl: species.evolution_chain?.url || null,
  });
  completed += 1;
  if (completed % 10 === 0) console.log(`Downloaded data and artwork for ${completed} Pokémon…`);
  await sleep(60);
}

// Resolve evolutionary depth and shared line IDs from the official species evolution-chain graph.
const rawByDex = new Map(rawEntries.map((entry) => [entry.nationalDex, entry]));
const chainUrls = [...new Set(rawEntries.map((entry) => entry._evolutionChainUrl).filter(Boolean))];
for (const chainUrl of chainUrls) {
  try {
    const response = await fetchJson(chainUrl);
    const rootSlug = response.chain.species.name;
    const visit = (node, stage) => {
      const speciesId = Number(node.species.url.match(/pokemon-species\/(\d+)\//)?.[1]);
      const entry = rawByDex.get(speciesId);
      if (entry) {
        entry.evolutionStage = stage;
        entry.evolutionLineId = rootSlug;
      }
      for (const child of node.evolves_to || []) visit(child, stage + 1);
    };
    visit(response.chain, 1);
  } catch (error) {
    console.warn(`Could not resolve evolution chain ${chainUrl}; keeping fallback stages.`, error?.message || error);
  }
  await sleep(30);
}
for (const entry of rawEntries) delete entry._evolutionChainUrl;

rawEntries.sort((a, b) => a.nationalDex - b.nationalDex);
await mkdir(DATA_DIR, { recursive: true });
await writeFile(path.join(DATA_DIR, "pokemon.json"), JSON.stringify(rawEntries, null, 2) + "\n");
await writeFile(path.join(DATA_DIR, "types.json"), JSON.stringify([...new Set(rawEntries.flatMap((p) => [p.type1, p.type2].filter(Boolean)))].sort(), null, 2) + "\n");
await writeFile(path.join(DATA_DIR, "habitats.json"), JSON.stringify([...new Set(rawEntries.map((p) => p.habitat))].sort(), null, 2) + "\n");
await writeFile(path.join(DATA_DIR, "colors.json"), JSON.stringify([...new Set(rawEntries.flatMap((p) => p.colors))].sort(), null, 2) + "\n");
await mkdir(path.join(appRoot, "data"), { recursive: true });
await writeFile(path.join(appRoot, "data", "pokemon.json"), JSON.stringify(rawEntries, null, 2) + "\n");
console.log(`\n✓ Synced ${rawEntries.length} Pokémon to ${DATA_DIR}.`);
console.log("✓ Artwork, silhouette source art, evolution metadata and best-effort TCG card images saved beneath assets/pokemon.");
console.log("Note: Russian names use the existing seed map, then PokeAPI species translations; untranslated names fall back to English.");
