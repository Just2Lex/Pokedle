import { createHmac } from "node:crypto";
import { GAME_CONFIG } from "@/config/game";
import { DAILY_RESET_TIME, GAME_TIMEZONE, getNextResetAt, getPuzzleDate } from "@/lib/game-calendar";
import { getPokemonAssetUrl, getPokemonCatalog } from "@/lib/pokemon-data";
import type { GameMode, Language, PokemonEntry } from "@/types/pokemon";

export const GAME_MODES: GameMode[] = ["classic", "card", "description", "silhouette"];

function getTimezone() {
  return GAME_TIMEZONE;
}
function getResetTime() {
  return DAILY_RESET_TIME;
}

export { getPuzzleDate, getNextResetAt };

export function getGameNumber(date: string): number {
  const start = Date.parse(`${GAME_CONFIG.firstGameDate}T00:00:00Z`);
  const current = Date.parse(`${date}T00:00:00Z`);
  return Math.floor((current - start) / 86_400_000) + 1;
}

export function getPuzzleSecret(): string {
  const secret = process.env.PUZZLE_SECRET;
  if (secret && secret.length >= 24) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("PUZZLE_SECRET must be set to a random value of at least 24 characters in production.");
  }
  return "local-development-only-pokemon-daily-secret";
}

function digestIndex(date: string, mode: GameMode, salt: number, count: number) {
  const digest = createHmac("sha256", getPuzzleSecret()).update(`${date}:${mode}:${salt}`).digest();
  return digest.readUInt32BE(0) % count;
}

export async function getDailyTargets(date = getPuzzleDate()): Promise<Record<GameMode, PokemonEntry>> {
  const pool = await getPokemonCatalog();
  if (pool.length < 4) throw new Error("At least four Pokémon must be present in database/pokemon.json to create independent daily puzzles.");
  const cardPool = pool.filter((pokemon) => Boolean(pokemon.assets.card));
  if (cardPool.length === 0) {
    throw new Error("No Pokémon has a real TCG card image. Run npm run database:sync before enabling the CARD mode.");
  }

  const targets = {} as Record<GameMode, PokemonEntry>;
  const used = new Set<string>();
  // CARD is selected first from entries with a real TCG scan. Other modes use the full catalog.
  const selectionOrder: GameMode[] = ["card", "classic", "description", "silhouette"];
  for (const mode of selectionOrder) {
    const candidates = mode === "card" ? cardPool : pool;
    const start = digestIndex(date, mode, 0, candidates.length);
    let chosen: PokemonEntry | undefined;
    for (let offset = 0; offset < candidates.length; offset += 1) {
      const candidate = candidates[(start + offset) % candidates.length];
      if (!used.has(candidate.id)) { chosen = candidate; break; }
    }
    if (!chosen) throw new Error(`Not enough distinct Pokémon to create the daily ${mode} puzzle.`);
    targets[mode] = chosen;
    used.add(chosen.id);
  }
  return targets;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function hideTargetName(text: string, target: PokemonEntry, language: Language) {
  const names = [...new Set([target.name[language], target.name.en, target.name.ru, target.slug].filter(Boolean))]
    .sort((a, b) => b.length - a.length);
  let safeText = text;
  for (const name of names) {
    safeText = safeText.replace(new RegExp(escapeRegExp(name), "gi"), language === "ru" ? "этот покемон" : "this Pokémon");
  }
  return safeText;
}

export function getQuoteForLanguage(pokemon: PokemonEntry, language: Language): { text: string; sourceLanguage: Language; available: boolean } {
  const localized = pokemon.quote[language];
  if (typeof localized === "string" && localized.trim()) {
    return { text: localized, sourceLanguage: language, available: true };
  }
  const fallbackLanguage: Language = language === "ru" ? "en" : "ru";
  const fallback = pokemon.quote[fallbackLanguage];
  if (typeof fallback === "string" && fallback.trim()) {
    return { text: fallback, sourceLanguage: fallbackLanguage, available: true };
  }
  return {
    text: language === "ru" ? "Факт об этом покемоне пока не добавлен." : "A fact about this Pokémon has not been added yet.",
    sourceLanguage: language,
    available: false,
  };
}

export async function getPuzzlePayload(language: Language = "ru") {
  const now = new Date();
  const date = getPuzzleDate(now);
  const gameNumber = getGameNumber(date);
  const nextResetAt = getNextResetAt(now).toISOString();
  const targets = await getDailyTargets(date);
  const descriptionQuote = getQuoteForLanguage(targets.description, language);
  const encodedDate = encodeURIComponent(date);
  return {
    date,
    gameNumber,
    nextResetAt,
    timezone: getTimezone(),
    resetTime: getResetTime(),
    testResetEnabled: isTestResetEnabled(),
    manualCardEditEnabled: isManualCardEditingEnabled(),
    manualCardEditRequiresToken: process.env.NODE_ENV === "production",
    partialTypesDefault: process.env.PARTIAL_TYPES?.toLowerCase() !== "false",
    puzzles: {
      classic: { mode: "classic", date, gameNumber, nextResetAt },
      // The server streams clue images so their storage paths and Pokédex IDs are not exposed in JSON.
      card: { mode: "card", date, gameNumber, nextResetAt, cardImageUrl: `/api/clue-image?mode=card&date=${encodedDate}` },
      description: {
        mode: "description", date, gameNumber, nextResetAt,
        clue: hideTargetName(descriptionQuote.text, targets.description, descriptionQuote.sourceLanguage),
        clueLanguage: descriptionQuote.sourceLanguage,
        clueAvailable: descriptionQuote.available,
      },
      silhouette: { mode: "silhouette", date, gameNumber, nextResetAt, silhouetteImageUrl: `/api/clue-image?mode=silhouette&date=${encodedDate}` },
    },
  };
}

/** Manual card edits write to the bundled JSON file; remote catalogs and serverless storage are read-only. */
export function isManualCardEditingEnabled(): boolean {
  const productionReady = process.env.ENABLE_MANUAL_CARD_EDIT === "true"
    && Boolean(process.env.MANUAL_CARD_EDIT_TOKEN?.trim());
  const permitted = process.env.NODE_ENV !== "production" || productionReady;
  return permitted && !process.env.POKEMON_DATA_URL?.trim() && process.env.VERCEL !== "1";
}

/** Manual progress reset is always available locally, and must be explicitly opted into on production. */
export function isTestResetEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_TEST_RESET === "true";
}

export function isValidMode(value: unknown): value is GameMode {
  return typeof value === "string" && GAME_MODES.includes(value as GameMode);
}
