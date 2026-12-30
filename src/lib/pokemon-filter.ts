import type { Language, PokemonOption } from "@/types/pokemon";

export type PokemonSortOrder = "pokedex" | "alphabetical";

export interface PokemonFilters {
  generation: string;
  type1: string;
  evolutionStage: string;
  habitat: string;
  sortOrder: PokemonSortOrder;
}

export const EMPTY_POKEMON_FILTERS: PokemonFilters = {
  generation: "all",
  type1: "all",
  evolutionStage: "all",
  habitat: "all",
  sortOrder: "pokedex",
};

export function hasActivePokemonFilters(filters: PokemonFilters): boolean {
  return filters.generation !== "all"
    || filters.type1 !== "all"
    || filters.evolutionStage !== "all"
    || filters.habitat !== "all";
}

export function filterPokemonOptions(
  options: PokemonOption[],
  query: string,
  usedIds: ReadonlySet<string>,
  filters: PokemonFilters,
  language: Language,
): PokemonOption[] {
  const normalizedQuery = query.trim().toLocaleLowerCase(language);
  if (!normalizedQuery && !hasActivePokemonFilters(filters) && filters.sortOrder === "pokedex") return [];

  const matches = options.filter((pokemon) => {
    if (usedIds.has(pokemon.id)) return false;
    if (filters.generation !== "all" && pokemon.generation !== Number(filters.generation)) return false;
    if (filters.type1 !== "all" && pokemon.type1 !== filters.type1) return false;
    if (filters.evolutionStage !== "all" && pokemon.evolutionStage !== Number(filters.evolutionStage)) return false;
    if (filters.habitat !== "all" && pokemon.habitat !== filters.habitat) return false;

    if (!normalizedQuery || normalizedQuery === "*") return true;
    return pokemon.name.ru.toLocaleLowerCase(language).includes(normalizedQuery)
      || pokemon.name.en.toLocaleLowerCase(language).includes(normalizedQuery)
      || pokemon.slug.toLocaleLowerCase("en").includes(normalizedQuery)
      || String(pokemon.nationalDex).padStart(3, "0").includes(normalizedQuery);
  });

  if (filters.sortOrder === "alphabetical") {
    matches.sort((left, right) => left.name[language].localeCompare(right.name[language], language, { sensitivity: "base" })
      || left.nationalDex - right.nationalDex);
  } else {
    matches.sort((left, right) => left.nationalDex - right.nationalDex);
  }
  return matches;
}
