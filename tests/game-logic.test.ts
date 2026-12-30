import test from "node:test";
import assert from "node:assert/strict";
import { compareClassic, getSilhouetteZoom } from "../src/lib/game-logic.ts";
import type { PokemonEntry } from "../src/types/pokemon";

const pokemon = (overrides: Partial<PokemonEntry> = {}): PokemonEntry => ({
  id: "0001", nationalDex: 1, slug: "bulbasaur", name: { ru: "Бульбазавр", en: "Bulbasaur" },
  type1: "grass", type2: "poison", habitat: "grassland", colors: ["green"],
  evolutionStage: 1, evolutionLineId: "bulbasaur-line", heightM: 0.7, weightKg: 6.9,
  generation: 1, ability: "Overgrow",
  assets: { icon: "icon.png", silhouette: "silhouette.png", card: "card.png" },
  quote: { ru: "Описание", en: "Description" },
  ...overrides,
});

test("each type slot is compared independently", () => {
  const guess = pokemon({ type1: "grass", type2: "water" });
  const feedback = compareClassic(guess, pokemon());
  assert.equal(feedback[0].state, "correct");
  assert.equal(feedback[1].state, "wrong");
});

test("swapped type slots are partial only when partial type matches are enabled", () => {
  const guess = pokemon({ type1: "poison", type2: "grass" });
  assert.equal(compareClassic(guess, pokemon())[0].state, "partial");
  assert.equal(compareClassic(guess, pokemon())[1].state, "partial");
  assert.equal(compareClassic(guess, pokemon(), false)[0].state, "wrong");
  assert.equal(compareClassic(guess, pokemon(), false)[1].state, "wrong");
});

test("single-type Pokémon correctly matches an empty second type slot", () => {
  const target = pokemon({ type1: "electric", type2: null });
  const feedback = compareClassic(pokemon({ type1: "electric", type2: null }), target);
  assert.equal(feedback[0].state, "correct");
  assert.equal(feedback[1].value, "none");
  assert.equal(feedback[1].state, "correct");
});

test("a missing second type is shown as an explicit empty slot", () => {
  const target = pokemon({ type1: "electric", type2: "water" });
  const feedback = compareClassic(pokemon({ type1: "electric", type2: null }), target);
  assert.equal(feedback[1].value, "none");
  assert.equal(feedback[1].state, "wrong");
});

test("colors distinguish exact, partial and no match across multiple colors", () => {
  const target = pokemon({ colors: ["green", "blue"] });
  assert.equal(compareClassic(pokemon({ colors: ["green", "blue"] }), target)[3].state, "correct");
  assert.equal(compareClassic(pokemon({ colors: ["green"] }), target)[3].state, "partial");
  assert.equal(compareClassic(pokemon({ colors: ["red"] }), target)[3].state, "wrong");
});

test("color order and duplicate entries do not change an exact match", () => {
  const target = pokemon({ colors: ["green", "blue"] });
  assert.equal(compareClassic(pokemon({ colors: ["blue", "green", "green"] }), target)[3].state, "correct");
});

test("height, weight, stage and generation point towards the target", () => {
  const guess = pokemon({ evolutionStage: 1, heightM: 0.5, weightKg: 4, generation: 1 });
  const target = pokemon({ evolutionStage: 3, heightM: 1.5, weightKg: 20, generation: 3 });
  const feedback = compareClassic(guess, target);
  assert.equal(feedback[4].direction, "up");
  assert.equal(feedback[5].direction, "up");
  assert.equal(feedback[6].direction, "up");
  assert.equal(feedback[7].direction, "up");
});

test("direction reverses for stage, height, weight and generation", () => {
  const guess = pokemon({ evolutionStage: 3, heightM: 2, weightKg: 40, generation: 4 });
  const target = pokemon({ evolutionStage: 1, heightM: 1, weightKg: 20, generation: 2 });
  const feedback = compareClassic(guess, target);
  assert.equal(feedback[4].direction, "down");
  assert.equal(feedback[5].direction, "down");
  assert.equal(feedback[6].direction, "down");
  assert.equal(feedback[7].direction, "down");
});


test("silhouette starts tightly cropped and reveals the full image after twelve misses", () => {
  assert.equal(getSilhouetteZoom(0), 3);
  assert.ok(getSilhouetteZoom(1) < getSilhouetteZoom(0));
  assert.ok(getSilhouetteZoom(4) < getSilhouetteZoom(1));
  assert.ok(getSilhouetteZoom(8) < getSilhouetteZoom(4));
  assert.equal(getSilhouetteZoom(12), 1);
  assert.equal(getSilhouetteZoom(20), 1);
});

test("silhouette zoom safely handles invalid attempt counts", () => {
  assert.equal(getSilhouetteZoom(-3), 3);
  assert.equal(getSilhouetteZoom(Number.NaN), 3);
});
