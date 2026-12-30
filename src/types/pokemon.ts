export type GameMode = "classic" | "card" | "description" | "silhouette";
export type Language = "ru" | "en";

export interface PokemonEntry {
  id: string;
  nationalDex: number;
  slug: string;
  name: { ru: string; en: string };
  type1: string;
  type2: string | null;
  habitat: string;
  colors: string[];
  evolutionStage: number;
  evolutionLineId: string;
  heightM: number;
  weightKg: number;
  generation: number;
  ability?: string | null;
  assets: { icon: string; silhouette: string; artwork?: string | null; card: string | null; tcgCardId?: string | null; cardSource?: "Pokemon.com" | "TCGdex" | "manual" | null; cardPageUrl?: string | null };
  quote: {
    ru: string;
    en: string;
    source?: {
      provider: "Pokedle";
      type: "curated-factual-clue";
      status: "curated";
    };
  };
}

export interface PokemonOption {
  id: string;
  nationalDex: number;
  slug: string;
  name: { ru: string; en: string };
  type1: string;
  type2: string | null;
  generation: number;
  evolutionStage: number;
  habitat: string;
  iconUrl: string;
  hasCard: boolean;
}

export interface ModePuzzle {
  mode: GameMode;
  date: string;
  gameNumber: number;
  clue?: string;
  clueLanguage?: Language;
  clueAvailable?: boolean;
  cardImageUrl?: string;
  silhouetteImageUrl?: string;
  nextResetAt: string;
}

export type MatchState = "correct" | "partial" | "wrong";
export interface FieldFeedback {
  state: MatchState;
  direction?: "up" | "down";
  value: string;
  label: string;
}

export interface ClassicFeedback {
  pokemon: { id: string; name: { ru: string; en: string }; iconUrl: string };
  fields: FieldFeedback[];
}

export interface GuessResult {
  correct: boolean;
  feedback?: ClassicFeedback;
  solution?: {
    id: string;
    nationalDex: number;
    name: { ru: string; en: string };
    iconUrl: string;
    artworkUrl: string;
  };
}

export interface AttemptRecord {
  pokemonId: string;
  correct: boolean;
  /** Snapshot keeps the icon and localized name visible even if the catalog changes later. */
  pokemonSnapshot?: {
    name: { ru: string; en: string };
    iconUrl: string;
    nationalDex: number;
  };
  feedback?: ClassicFeedback;
  at: number;
}

export interface ModeHint {
  level: 1 | 2;
  type1: string;
  generation: number;
  type2?: string | null;
  habitat?: string;
  colors?: string[];
}

export interface ModeProgress {
  attempts: AttemptRecord[];
  solved: boolean;
  hints?: ModeHint[];
  startedAt?: number;
  completedAt?: number;
  solution?: GuessResult["solution"];
}

export interface EndlessSaveData {
  round: number;
  roundsCompleted: number;
  progress: Partial<Record<GameMode, ModeProgress>>;
}

export interface SaveData {
  version: 1;
  language: Language;
  partialTypes: boolean;
  progress: Record<string, Partial<Record<GameMode, ModeProgress>>>;
  endless?: EndlessSaveData;
}
