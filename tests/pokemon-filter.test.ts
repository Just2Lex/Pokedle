import { strict as assert } from "node:assert";
import { test } from "node:test";
import { EMPTY_POKEMON_FILTERS, filterPokemonOptions } from "../src/lib/pokemon-filter.ts";
import type { PokemonOption } from "../src/types/pokemon.ts";

function makePokemon(
  dex: number,
  ru: string,
  en: string,
  generation: number,
  type1: string,
  evolutionStage: number,
  habitat: string,
  type2: string | null = null,
): PokemonOption {
  return {
    id: String(dex).padStart(4, "0"),
    nationalDex: dex,
    slug: en.toLowerCase().replaceAll(" ", "-"),
    name: { ru, en },
    type1,
    type2,
    generation,
    evolutionStage,
    habitat,
    iconUrl: `/icon/${dex}.png`,
    hasCard: true,
  };
}

const options = [
  makePokemon(1, "Бульбазавр", "Bulbasaur", 1, "grass", 1, "grassland", "poison"),
  makePokemon(4, "Чармандер", "Charmander", 1, "fire", 1, "mountain"),
  makePokemon(7, "Сквиртл", "Squirtle", 1, "water", 1, "waters-edge"),
  makePokemon(25, "Пикачу", "Pikachu", 1, "electric", 2, "forest"),
  makePokemon(152, "Чикорита", "Chikorita", 2, "grass", 1, "grassland"),
  makePokemon(155, "Синдаквил", "Cyndaquil", 2, "fire", 1, "mountain"),
  makePokemon(158, "Тотодайл", "Totodile", 2, "water", 1, "waters-edge"),
  makePokemon(172, "Пичу", "Pichu", 2, "electric", 1, "forest"),
  makePokemon(252, "Трико", "Treecko", 3, "grass", 1, "forest"),
  makePokemon(255, "Торчик", "Torchic", 3, "fire", 1, "grassland"),
  makePokemon(258, "Мадкип", "Mudkip", 3, "water", 1, "waters-edge"),
  makePokemon(300, "Энаб", "Skitty", 3, "normal", 1, "urban"),
];

test("single-character search includes matching Pokémon from every generation", () => {
  const results = filterPokemonOptions(options, "i", new Set(), EMPTY_POKEMON_FILTERS, "en");
  assert.ok(results.length > 7, `expected more than seven matches, got ${results.length}`);
  assert.deepEqual(new Set(results.map((pokemon) => pokemon.generation)), new Set([1, 2, 3]));
});

test("generation, primary type, evolution stage and habitat filters combine", () => {
  const results = filterPokemonOptions(options, "", new Set(), {
    ...EMPTY_POKEMON_FILTERS,
    generation: "3",
    type1: "water",
    evolutionStage: "1",
    habitat: "waters-edge",
  }, "en");
  assert.deepEqual(results.map((pokemon) => pokemon.slug), ["mudkip"]);
});

test("type filter uses only the first type", () => {
  const poison = filterPokemonOptions(options, "", new Set(), {
    ...EMPTY_POKEMON_FILTERS,
    type1: "poison",
  }, "en");
  assert.equal(poison.length, 0, "Bulbasaur has Poison as its secondary type only");

  const grass = filterPokemonOptions(options, "", new Set(), {
    ...EMPTY_POKEMON_FILTERS,
    type1: "grass",
  }, "en");
  assert.ok(grass.some((pokemon) => pokemon.slug === "bulbasaur"));
});

test("alphabetical sorting is localized while default sorting follows National Dex", () => {
  const alphabetical = filterPokemonOptions(options, "", new Set(), {
    ...EMPTY_POKEMON_FILTERS,
    sortOrder: "alphabetical",
  }, "en");
  assert.deepEqual(alphabetical.map((pokemon) => pokemon.name.en), [...options]
    .sort((left, right) => left.name.en.localeCompare(right.name.en, "en", { sensitivity: "base" }))
    .map((pokemon) => pokemon.name.en));

  const pokedex = filterPokemonOptions([...options].reverse(), "*", new Set(), EMPTY_POKEMON_FILTERS, "en");
  assert.deepEqual(pokedex.map((pokemon) => pokemon.nationalDex), options.map((pokemon) => pokemon.nationalDex));
});

test("used Pokémon are omitted from search results", () => {
  const used = new Set(["0001", "0152"]);
  const results = filterPokemonOptions(options, "a", used, EMPTY_POKEMON_FILTERS, "en");
  assert.equal(results.some((pokemon) => used.has(pokemon.id)), false);
});
