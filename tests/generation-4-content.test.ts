import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const root = path.resolve(process.cwd());
const content = JSON.parse(readFileSync(path.join(root, "database", "generation-4-content.json"), "utf8")) as Array<{
  nationalDex: number;
  slug: string;
  nameRu: string;
  nameEn: string;
  habitat: string;
  quote: {
    ru: string;
    en: string;
    source: { provider: string; type: string; status: string };
  };
}>;

test("Generation IV editorial content contains exactly National Dex #387–493", () => {
  assert.equal(content.length, 107);
  assert.deepEqual(content.map((entry) => entry.nationalDex), Array.from({ length: 107 }, (_, index) => index + 387));
});

test("Generation IV canonical slugs and bilingual names are present and unique", () => {
  assert.equal(new Set(content.map((entry) => entry.slug)).size, 107);
  assert.equal(new Set(content.map((entry) => entry.nameEn.toLocaleLowerCase("en"))).size, 107);
  for (const entry of content) {
    assert.match(entry.slug, /^[a-z0-9-]+$/);
    assert.ok(entry.nameRu.trim(), `Missing Russian name for #${entry.nationalDex}`);
    assert.ok(entry.nameEn.trim(), `Missing English name for #${entry.nationalDex}`);
  }
});

test("Every Generation IV Pokémon has a supported Pokedle habitat classification", async () => {
  const habitats = JSON.parse(readFileSync(path.join(root, "database", "habitats.json"), "utf8")) as string[];
  for (const entry of content) {
    assert.ok(habitats.includes(entry.habitat), `Unsupported habitat ${entry.habitat} for #${entry.nationalDex}`);
  }
});

test("Every Generation IV Pokémon has bilingual factual clues with Pokedle metadata", () => {
  for (const entry of content) {
    assert.ok(entry.quote.ru.trim(), `Missing Russian clue for #${entry.nationalDex}`);
    assert.ok(entry.quote.en.trim(), `Missing English clue for #${entry.nationalDex}`);
    assert.deepEqual(entry.quote.source, {
      provider: "Pokedle",
      type: "curated-factual-clue",
      status: "curated",
    });
  }
});
