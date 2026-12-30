import { createHmac } from "node:crypto";
import { getPokemonCatalog } from "@/lib/pokemon-data";
import { getPuzzleSecret, getQuoteForLanguage, hideTargetName } from "@/lib/daily";
import type { GameMode, Language, PokemonEntry } from "@/types/pokemon";

export const ENDLESS_MODES: GameMode[] = ["classic", "card", "description", "silhouette"];

function randomAt(seed: string, counter: number): number {
  const digest = createHmac("sha256", getPuzzleSecret())
    .update(`${seed}:${counter}`)
    .digest();
  return digest.readUInt32BE(0);
}

function deterministicShuffle<T>(items: T[], seed: string): T[] {
  const result = [...items];
  let counter = 0;
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomAt(seed, counter++) % (index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function createDeck<T extends { id: string }>(items: T[], cycle: number, roundsPerDeck: number): T[] {
  const baseSeed = `pokedle-endless-pokedex-v1:${cycle}`;
  if (cycle === 0) return deterministicShuffle(items, baseSeed);

  // At the boundary between catalogue cycles, guarantee that the first new
  // round does not reuse any of the four Pokémon from the previous round.
  const previousDeck = deterministicShuffle(items, `pokedle-endless-pokedex-v1:${cycle - 1}`);
  const previousLastRound = new Set(
    previousDeck.slice((roundsPerDeck - 1) * 4, roundsPerDeck * 4).map((pokemon) => pokemon.id),
  );
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const deck = deterministicShuffle(items, `${baseSeed}:${attempt}`);
    const firstRound = deck.slice(0, 4);
    if (firstRound.every((pokemon) => !previousLastRound.has(pokemon.id))) return deck;
  }
  throw new Error("Could not create a non-repeating endless round at the catalogue cycle boundary.");
}

/**
 * Endless rounds consume a deterministic shuffled Pokédex deck in groups of four.
 * This keeps all four answers distinct within a round and prevents an answer from
 * repeating in immediately adjacent rounds until the catalogue deck cycles.
 */
export async function getEndlessTargets(round: number): Promise<Record<GameMode, PokemonEntry>> {
  if (!Number.isSafeInteger(round) || round < 1) throw new Error("Invalid endless round.");
  const pool = (await getPokemonCatalog()).slice().sort((a, b) => a.nationalDex - b.nationalDex);
  if (pool.length < 4) throw new Error("At least four Pokémon are required for endless mode.");

  const cardPool = pool.filter((pokemon) => Boolean(pokemon.assets.card));
  if (cardPool.length === 0) throw new Error("No Pokémon has a real TCG card image, so endless CARD mode is unavailable.");

  const roundsPerDeck = Math.floor(pool.length / 4);
  const cycle = Math.floor((round - 1) / roundsPerDeck);
  const roundInCycle = (round - 1) % roundsPerDeck;
  const deck = createDeck(pool, cycle, roundsPerDeck);
  const chunk = deck.slice(roundInCycle * 4, roundInCycle * 4 + 4);
  const previousRoundIds = roundInCycle > 0
    ? new Set(deck.slice((roundInCycle - 1) * 4, roundInCycle * 4).map((pokemon) => pokemon.id))
    : cycle > 0
      ? new Set(deterministicShuffle(pool, `pokedle-endless-pokedex-v1:${cycle - 1}`)
        .slice((roundsPerDeck - 1) * 4, roundsPerDeck * 4).map((pokemon) => pokemon.id))
      : new Set<string>();
  const used = new Set<string>();
  const targets = {} as Record<GameMode, PokemonEntry>;

  let cardTarget = chunk.find((pokemon) => Boolean(pokemon.assets.card));
  if (!cardTarget) {
    const cardDeck = deterministicShuffle(cardPool, `pokedle-endless-cards-v1:${cycle}:${roundInCycle}`);
    cardTarget = cardDeck.find((pokemon) => !used.has(pokemon.id) && !previousRoundIds.has(pokemon.id))
      ?? cardDeck.find((pokemon) => !used.has(pokemon.id));
  }
  if (!cardTarget) throw new Error("Could not find a distinct Pokémon with a TCG card for this endless round.");
  targets.card = cardTarget;
  used.add(cardTarget.id);

  for (const mode of ["classic", "description", "silhouette"] as const) {
    const fromRound = chunk.find((pokemon) => !used.has(pokemon.id));
    const chosen = fromRound ?? pool.find((pokemon) => !used.has(pokemon.id) && !previousRoundIds.has(pokemon.id))
      ?? pool.find((pokemon) => !used.has(pokemon.id));
    if (!chosen) throw new Error(`Could not select a distinct Pokémon for endless ${mode}.`);
    targets[mode] = chosen;
    used.add(chosen.id);
  }

  return targets;
}

export async function getEndlessPuzzlePayload(
  round: number,
  language: Language = "ru",
  resolvedTargets?: Record<GameMode, PokemonEntry>,
) {
  const targets = resolvedTargets ?? await getEndlessTargets(round);
  const descriptionQuote = getQuoteForLanguage(targets.description, language);
  return {
    round,
    puzzles: {
      classic: { mode: "classic", date: `endless-${round}`, gameNumber: round, nextResetAt: "" },
      card: {
        mode: "card", date: `endless-${round}`, gameNumber: round, nextResetAt: "",
        cardImageUrl: `/api/clue-image?mode=endless-card&round=${round}`,
      },
      description: {
        mode: "description", date: `endless-${round}`, gameNumber: round, nextResetAt: "",
        clue: hideTargetName(descriptionQuote.text, targets.description, descriptionQuote.sourceLanguage),
        clueLanguage: descriptionQuote.sourceLanguage,
        clueAvailable: descriptionQuote.available,
      },
      silhouette: {
        mode: "silhouette", date: `endless-${round}`, gameNumber: round, nextResetAt: "",
        silhouetteImageUrl: `/api/clue-image?mode=endless-silhouette&round=${round}`,
      },
    },
  };
}

export function getEndlessSolution(pokemon: PokemonEntry) {
  return {
    id: pokemon.id,
    nationalDex: pokemon.nationalDex,
    name: pokemon.name,
    iconUrl: `/api/pokemon-image?id=${pokemon.id}&kind=icon`,
    artworkUrl: `/api/pokemon-image?id=${pokemon.id}&kind=artwork`,
  };
}

export function isValidEndlessLanguage(value: string | null): value is Language {
  return value === "ru" || value === "en";
}
