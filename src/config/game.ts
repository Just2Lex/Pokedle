import type { GameMode } from "@/types/pokemon";

export const MODES: Array<{
  id: GameMode;
  title: string;
  icon: string;
  description: { ru: string; en: string };
  accent: string;
}> = [
  { id: "classic", title: "CLASSIC", icon: "🔍", description: { ru: "Сопоставляй характеристики и находи цель", en: "Compare attributes and find the answer" }, accent: "mint" },
  { id: "card", title: "CARD", icon: "🃏", description: { ru: "Узнай покемона по размытой карте TCG", en: "Identify the Pokémon from a blurred TCG card" }, accent: "violet" },
  { id: "description", title: "DESCRIPTION", icon: "📖", description: { ru: "Прочитай описание из Pokédex", en: "Read the Pokédex field description" }, accent: "amber" },
  { id: "silhouette", title: "SILHOUETTE", icon: "👤", description: { ru: "Распознай форму в темноте", en: "Recognize the shape in the dark" }, accent: "coral" },
];

export const GAME_CONFIG = {
  defaultLanguage: "ru" as const,
  defaultPartialTypes: true,
  storageKey: "pokedaily.save.v1",
  historyLimit: 365,
  firstGameDate: "2024-01-01",
};

export const RESET_TIME_FALLBACK = "00:00";
export const TIMEZONE_FALLBACK = "Europe/Moscow";
