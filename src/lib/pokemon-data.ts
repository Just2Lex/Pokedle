import { readFile, mkdir, writeFile, rename, unlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type { PokemonEntry, PokemonOption } from "@/types/pokemon";

const DATABASE_DIR = path.join(process.cwd(), "database");
const LOCAL_DATA = path.join(DATABASE_DIR, "pokemon.json");
const CACHE_DIR = path.join(DATABASE_DIR, ".cache");
const CACHE_FILE = path.join(CACHE_DIR, "pokemon.json");
const CACHE_TTL = 5 * 60 * 1000;

let memoryCatalog: { data: PokemonEntry[]; at: number } | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateCatalog(value: unknown): PokemonEntry[] {
  if (!Array.isArray(value) || value.length < 4) {
    throw new Error("Pokemon catalog must be an array containing at least four entries.");
  }
  const ids = new Set<string>();
  const dexNumbers = new Set<number>();
  for (const [index, raw] of value.entries()) {
    if (!isRecord(raw)) throw new Error(`Entry ${index} is not an object.`);
    const p = raw as unknown as PokemonEntry;
    const requiredStrings = [p.id, p.slug, p.type1, p.habitat, p.evolutionLineId];
    if (requiredStrings.some((item) => typeof item !== "string" || !item.trim())) {
      throw new Error(`Entry ${index} is missing a required string field.`);
    }
    if (!/^\d{4}$/.test(p.id)) throw new Error(`Invalid id "${p.id}". Use four digits.`);
    if (!Number.isInteger(p.nationalDex) || p.nationalDex < 1) throw new Error(`Invalid nationalDex for ${p.id}.`);
    if (ids.has(p.id)) throw new Error(`Duplicate id: ${p.id}.`);
    if (dexNumbers.has(p.nationalDex)) throw new Error(`Duplicate nationalDex: ${p.nationalDex}.`);
    if (Number(p.id) !== p.nationalDex) throw new Error(`id and nationalDex do not match for ${p.id}.`);
    ids.add(p.id);
    dexNumbers.add(p.nationalDex);
    if (!isRecord(p.name) || typeof p.name.ru !== "string" || typeof p.name.en !== "string") {
      throw new Error(`Entry ${p.id} must have Russian and English names.`);
    }
    if (p.type2 !== null && typeof p.type2 !== "string") throw new Error(`Invalid type2 for ${p.id}.`);
    if (!Array.isArray(p.colors) || p.colors.length === 0 || p.colors.some((c) => typeof c !== "string")) {
      throw new Error(`Entry ${p.id} must have at least one color.`);
    }
    if (!Number.isInteger(p.evolutionStage) || p.evolutionStage < 1) throw new Error(`Invalid evolutionStage for ${p.id}.`);
    if (!Number.isFinite(p.heightM) || p.heightM <= 0 || !Number.isFinite(p.weightKg) || p.weightKg <= 0) {
      throw new Error(`Invalid height or weight for ${p.id}.`);
    }
    if (!Number.isInteger(p.generation) || p.generation < 1 || p.generation > 9) throw new Error(`Invalid generation for ${p.id}.`);
    if (p.ability !== undefined && p.ability !== null && typeof p.ability !== "string") throw new Error(`Invalid ability for ${p.id}.`);
    if (!isRecord(p.assets) || [p.assets.icon, p.assets.silhouette].some((item) => typeof item !== "string" || !item)) {
      throw new Error(`Entry ${p.id} must define icon and silhouette asset paths.`);
    }
    if (p.assets.card !== null && (typeof p.assets.card !== "string" || !p.assets.card.trim())) {
      throw new Error(`Entry ${p.id} must define a valid card image URL/path, or null.`);
    }
    if (p.assets.tcgCardId !== undefined && p.assets.tcgCardId !== null && (typeof p.assets.tcgCardId !== "string" || !p.assets.tcgCardId.trim())) {
      throw new Error(`Entry ${p.id} has an invalid tcgCardId.`);
    }
    if (p.assets.card === null && p.assets.tcgCardId !== undefined && p.assets.tcgCardId !== null) {
      throw new Error(`Entry ${p.id} must set tcgCardId to null when no card image is assigned.`);
    }
    if (p.assets.cardSource !== undefined && p.assets.cardSource !== null && !["Pokemon.com", "TCGdex", "manual"].includes(p.assets.cardSource)) {
      throw new Error(`Entry ${p.id} has an invalid cardSource.`);
    }
    if (p.assets.cardPageUrl !== undefined && p.assets.cardPageUrl !== null && (typeof p.assets.cardPageUrl !== "string" || !p.assets.cardPageUrl.startsWith("https://"))) {
      throw new Error(`Entry ${p.id} has an invalid cardPageUrl.`);
    }
    if (p.assets.artwork !== undefined && p.assets.artwork !== null && typeof p.assets.artwork !== "string") {
      throw new Error(`Invalid artwork asset for ${p.id}.`);
    }
    if (!isRecord(p.quote) || typeof p.quote.ru !== "string" || !p.quote.ru.trim() || typeof p.quote.en !== "string" || !p.quote.en.trim()) {
      throw new Error(`Entry ${p.id} must include a Russian and English factual clue.`);
    }
    if (p.quote.source !== undefined && (!isRecord(p.quote.source)
      || p.quote.source.provider !== "Pokedle"
      || p.quote.source.type !== "curated-factual-clue"
      || p.quote.source.status !== "curated")) {
      throw new Error(`Entry ${p.id} has invalid DESCRIPTION source metadata.`);
    }
  }
  return value as PokemonEntry[];
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, "utf8")) as unknown;
}

async function persistCache(data: PokemonEntry[]) {
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(CACHE_FILE, JSON.stringify(data), "utf8");
  } catch {
    // Some serverless targets use a read-only filesystem; memory + bundled data still work.
  }
}

export async function getPokemonCatalog(): Promise<PokemonEntry[]> {
  if (memoryCatalog && Date.now() - memoryCatalog.at < CACHE_TTL) return memoryCatalog.data;

  const remoteUrl = process.env.POKEMON_DATA_URL?.trim();
  if (remoteUrl) {
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      const privateToken = process.env.POKEMON_DATA_TOKEN?.trim();
      if (privateToken) headers.Authorization = `Bearer ${privateToken}`;
      const response = await fetch(remoteUrl, { cache: "no-store", headers });
      if (!response.ok) throw new Error(`GitHub data source returned ${response.status}.`);
      const remote = validateCatalog(await response.json());
      memoryCatalog = { data: remote, at: Date.now() };
      await persistCache(remote);
      return remote;
    } catch (error) {
      console.warn("Could not load the GitHub Pokémon catalog; trying the last local cache.", error);
    }
  }

  // The canonical local file wins when no remote catalog is configured. If a remote
  // source is configured but temporarily unavailable, prefer its last successful cache.
  const fallbackCandidates = remoteUrl ? [CACHE_FILE, LOCAL_DATA] : [LOCAL_DATA, CACHE_FILE];
  for (const candidate of fallbackCandidates) {
    try {
      const data = validateCatalog(await readJson(candidate));
      memoryCatalog = { data, at: Date.now() };
      return data;
    } catch (error) {
      if (candidate === LOCAL_DATA) console.error("Bundled Pokémon catalog could not be loaded.", error);
    }
  }
  throw new Error("No valid Pokémon catalog is available. Check database/pokemon.json and POKEMON_DATA_URL.");
}

/** Save a manually supplied card image URL into the canonical local Pokémon catalog. */
export async function setPokemonCardImage(pokemonId: string, imageUrl: string): Promise<PokemonEntry> {
  if (process.env.POKEMON_DATA_URL?.trim()) {
    throw new Error("Manual edits are disabled while POKEMON_DATA_URL is configured. Update the remote catalog instead.");
  }

  const catalog = await getPokemonCatalog();
  const index = catalog.findIndex((pokemon) => pokemon.id === pokemonId);
  if (index < 0) throw new Error("Pokémon was not found in the catalog.");

  const imageHost = new URL(imageUrl).hostname.toLowerCase();
  const cardSource: NonNullable<PokemonEntry["assets"]["cardSource"]> =
    ["assets.pokemon.com", "images.pokemon.com", "www.pokemon.com", "press.pokemon.com"].includes(imageHost)
      ? "Pokemon.com"
      : imageHost === "assets.tcgdex.net"
        ? "TCGdex"
        : "manual";
  const nextCatalog = catalog.map((pokemon, currentIndex) => currentIndex === index
    ? {
        ...pokemon,
        assets: {
          ...pokemon.assets,
          card: imageUrl,
          tcgCardId: null,
          cardSource,
          cardPageUrl: null,
        },
      }
    : pokemon);
  validateCatalog(nextCatalog);

  const json = `${JSON.stringify(nextCatalog, null, 2)}\n`;
  await mkdir(DATABASE_DIR, { recursive: true });
  const temporaryFile = `${LOCAL_DATA}.${process.pid}.tmp`;
  try {
    await writeFile(temporaryFile, json, "utf8");
    await rename(temporaryFile, LOCAL_DATA);
  } catch (error) {
    try { await unlink(temporaryFile); } catch { /* No temporary file to clean up. */ }
    throw error;
  }

  await persistCache(nextCatalog);
  memoryCatalog = { data: nextCatalog, at: Date.now() };
  return nextCatalog[index];
}

export function toPokemonOption(pokemon: PokemonEntry): PokemonOption {
  return {
    id: pokemon.id,
    nationalDex: pokemon.nationalDex,
    slug: pokemon.slug,
    name: pokemon.name,
    type1: pokemon.type1,
    type2: pokemon.type2,
    generation: pokemon.generation,
    evolutionStage: pokemon.evolutionStage,
    habitat: pokemon.habitat,
    iconUrl: `/api/pokemon-image?id=${pokemon.id}&kind=icon`,
    hasCard: Boolean(pokemon.assets.card),
  };
}

function githubAssetBase(): string | null {
  const explicit = process.env.POKEMON_ASSET_BASE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  const dataUrl = process.env.POKEMON_DATA_URL?.trim();
  if (dataUrl) return dataUrl.replace(/\/pokemon\.json(?:\?.*)?$/, "").replace(/\/$/, "");
  return null;
}

export function getPokemonAssetUrl(pokemon: PokemonEntry, kind: "icon" | "silhouette" | "card" | "artwork"): string {
  const relative = pokemon.assets[kind];
  if (relative && /^https?:\/\//i.test(relative)) return relative;
  if (relative) {
    const cleanRelative = relative.replace(/^\/+/, "").replace(/^database\//, "");
    const localAsset = path.resolve(DATABASE_DIR, cleanRelative);
    if (localAsset.startsWith(`${DATABASE_DIR}${path.sep}`) && existsSync(localAsset)) {
      return `/database-assets/${cleanRelative.split(path.sep).join("/")}`;
    }
    const base = githubAssetBase();
    if (base) return `${base}/${cleanRelative.split(path.sep).join("/")}`;
  }
  if (kind === "card") {
    throw new Error(`No real Pokémon TCG card is available for ${pokemon.slug}. Run npm run database:sync to populate database/media/cards.`);
  }
  if (kind === "icon") return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemon.nationalDex}.png`;
  if (kind === "silhouette") return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.nationalDex}.png`;
  return pokemon.assets.artwork && /^https?:\/\//i.test(pokemon.assets.artwork)
    ? pokemon.assets.artwork
    : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.nationalDex}.png`;
}
