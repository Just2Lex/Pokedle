import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const database = path.join(root, "database");
const file = path.join(database, "pokemon.json");
const checkAssets = process.argv.includes("--assets");
const strictFacts = process.argv.includes("--strict-facts");
const strictGenerationArg = process.argv.find((argument) => argument.startsWith("--strict-generation="));
const strictGeneration = strictGenerationArg ? Number(strictGenerationArg.split("=")[1]) : null;
const generationDexRanges = new Map([
  [1, [1, 151]], [2, [152, 251]], [3, [252, 386]], [4, [387, 493]],
  [5, [494, 649]], [6, [650, 721]], [7, [722, 809]], [8, [810, 905]], [9, [906, 1025]],
]);
if (strictGeneration !== null && !generationDexRanges.has(strictGeneration)) {
  throw new Error(`Unsupported generation ${strictGeneration}; expected a value from 1 to 9.`);
}
const entries = JSON.parse(await readFile(file, "utf8"));
const allowedTypes = new Set(JSON.parse(await readFile(path.join(database, "types.json"), "utf8")));
const allowedHabitats = new Set(JSON.parse(await readFile(path.join(database, "habitats.json"), "utf8")));
const allowedColors = new Set(JSON.parse(await readFile(path.join(database, "colors.json"), "utf8")));
if (!Array.isArray(entries) || entries.length < 4) throw new Error("database/pokemon.json must contain at least four Pokémon.");
const ids = new Set();
const dex = new Set();
const required = ["id", "nationalDex", "slug", "name", "type1", "habitat", "colors", "evolutionStage", "evolutionLineId", "heightM", "weightKg", "generation", "assets", "quote"];
for (const [index, p] of entries.entries()) {
  for (const key of required) if (!(key in p)) throw new Error(`Entry ${index} is missing ${key}.`);
  if (!/^\d{4}$/.test(p.id)) throw new Error(`${p.slug}: id must be four digits.`);
  if (!Number.isInteger(p.nationalDex) || Number(p.id) !== p.nationalDex) throw new Error(`${p.id}: id must match nationalDex.`);
  if (ids.has(p.id)) throw new Error(`Duplicate id: ${p.id}`);
  if (dex.has(p.nationalDex)) throw new Error(`Duplicate national dex: ${p.nationalDex}`);
  ids.add(p.id); dex.add(p.nationalDex);
  if (!allowedTypes.has(p.type1) || (p.type2 !== null && !allowedTypes.has(p.type2))) throw new Error(`${p.id}: unknown Pokémon type.`);
  if (!allowedHabitats.has(p.habitat)) throw new Error(`${p.id}: unknown habitat.`);
  if (!Array.isArray(p.colors) || !p.colors.length || p.colors.some((color) => !allowedColors.has(color)) || new Set(p.colors).size !== p.colors.length) throw new Error(`${p.id}: invalid or duplicate colors.`);
  if (!Number.isInteger(p.evolutionStage) || p.evolutionStage < 1 || typeof p.evolutionLineId !== "string" || !p.evolutionLineId) throw new Error(`${p.id}: invalid evolution metadata.`);
  if (!Number.isInteger(p.generation) || p.generation < 1 || p.generation > 9) throw new Error(`${p.id}: invalid generation.`);
  if (p.ability !== undefined && p.ability !== null && typeof p.ability !== "string") throw new Error(`${p.id}: invalid ability.`);
  if (!p.name?.ru || !p.name?.en) throw new Error(`${p.id}: both names are required.`);
  if (!p.assets?.icon || !p.assets?.silhouette) throw new Error(`${p.id}: icon and silhouette are required.`);
  if (p.assets.card !== null && (typeof p.assets.card !== "string" || !p.assets.card.trim())) throw new Error(`${p.id}: card must be a valid image URL/path or null.`);
  if (p.assets.tcgCardId !== null && (typeof p.assets.tcgCardId !== "string" || !p.assets.tcgCardId.trim())) throw new Error(`${p.id}: invalid tcgCardId.`);
  if (p.assets.cardSource !== undefined && p.assets.cardSource !== null && !["Pokemon.com", "TCGdex", "manual"].includes(p.assets.cardSource)) throw new Error(`${p.id}: invalid cardSource.`);
  if (p.assets.cardPageUrl !== undefined && p.assets.cardPageUrl !== null && (typeof p.assets.cardPageUrl !== "string" || !p.assets.cardPageUrl.startsWith("https://"))) throw new Error(`${p.id}: invalid cardPageUrl.`);
  if (p.assets.card === null && p.assets.tcgCardId !== null) throw new Error(`${p.id}: tcgCardId must be null when no card image is assigned.`);
  if (p.assets.artwork !== undefined && p.assets.artwork !== null && typeof p.assets.artwork !== "string") throw new Error(`${p.id}: invalid artwork path.`);
  if (typeof p.quote?.ru !== "string" || typeof p.quote?.en !== "string" || (!p.quote.ru.trim() && !p.quote.en.trim())) throw new Error(`${p.id}: at least one Russian or English factual clue is required.`);
  if (p.quote?.source !== undefined && (p.quote.source.provider !== "Pokedle" || p.quote.source.type !== "curated-factual-clue" || p.quote.source.status !== "curated")) throw new Error(`${p.id}: invalid DESCRIPTION source metadata.`);
  if (!Number.isFinite(p.heightM) || p.heightM <= 0 || !Number.isFinite(p.weightKg) || p.weightKg <= 0) throw new Error(`${p.id}: invalid dimensions.`);
  if (checkAssets) {
    for (const key of ["icon", "silhouette", "artwork", "card"]) {
      const asset = p.assets[key];
      if (!asset || /^https?:\/\//i.test(asset)) continue;
      const clean = asset.replace(/^\/+/, "").replace(/^database\//, "");
      const target = path.resolve(database, clean);
      if (!target.startsWith(`${database}${path.sep}`)) throw new Error(`${p.id}: invalid asset path ${asset}`);
      try { await access(target); } catch { throw new Error(`${p.id}: missing database asset ${target}`); }
    }
  }
}
const withCards = entries.filter((p) => Boolean(p.assets.card)).length;
const hasFactualClue = (p) => typeof p.quote?.ru === "string" && p.quote.ru.trim().length > 0
  && typeof p.quote?.en === "string" && p.quote.en.trim().length > 0
  && p.quote?.source?.provider === "Pokedle"
  && p.quote?.source?.type === "curated-factual-clue"
  && p.quote?.source?.status === "curated";
const generationSummary = [...new Set(entries.map((p) => p.generation))].sort((a, b) => a - b).map((generation) => {
  const group = entries.filter((p) => p.generation === generation);
  return {
    generation,
    count: group.length,
    cards: group.filter((p) => Boolean(p.assets.card)).length,
    clues: group.filter(hasFactualClue).length,
  };
});
console.log(`✓ ${entries.length} Pokémon validated (${ids.size} unique IDs, ${dex.size} unique Pokédex numbers).`);
console.log(`✓ ${withCards} entries have a card image; CARD mode selects from this group.`);
console.log("Generation coverage:");
for (const summary of generationSummary) {
  console.log(`  Gen ${summary.generation}: ${summary.count} Pokémon, ${summary.cards} cards, ${summary.clues} curated bilingual clues.`);
}

if (strictFacts) {
  const gen1 = entries.filter((p) => p.generation === 1);
  const factualClues = gen1.filter(hasFactualClue).length;
  const issues = [];
  if (gen1.length !== 151) issues.push(`expected 151 Gen I entries, found ${gen1.length}`);
  if (factualClues !== 151) issues.push(`expected 151 Russian/English factual clues, found ${factualClues}`);
  if (issues.length) throw new Error(`Strict Gen I factual-clue validation failed: ${issues.join("; ")}.`);
  console.log("✓ Strict Gen I factual-clue validation passed: all 151 Pokémon have Russian and English factual clues.");
}

if (strictGeneration !== null) {
  const [firstDex, lastDex] = generationDexRanges.get(strictGeneration);
  const group = entries.filter((p) => p.generation === strictGeneration);
  const expectedCount = lastDex - firstDex + 1;
  const foundDex = new Set(group.map((p) => p.nationalDex));
  const missingDex = [];
  for (let nationalDex = firstDex; nationalDex <= lastDex; nationalDex += 1) {
    if (!foundDex.has(nationalDex)) missingDex.push(nationalDex);
  }
  const wrongGeneration = entries.filter((p) => p.nationalDex >= firstDex && p.nationalDex <= lastDex && p.generation !== strictGeneration);
  const groupWithoutClues = group.filter((p) => !hasFactualClue(p));
  const issues = [];
  if (group.length !== expectedCount) issues.push(`expected ${expectedCount} entries, found ${group.length}`);
  if (missingDex.length) issues.push(`missing National Dex IDs: ${missingDex.slice(0, 20).join(", ")}${missingDex.length > 20 ? "…" : ""}`);
  if (wrongGeneration.length) issues.push(`${wrongGeneration.length} entries in Dex range ${firstDex}-${lastDex} have a different generation value`);
  if (groupWithoutClues.length) issues.push(`${groupWithoutClues.length} entries are missing bilingual curated Russian/English factual clues`);
  if (issues.length) throw new Error(`Strict Gen ${strictGeneration} validation failed: ${issues.join("; ")}.`);
  console.log(`✓ Strict Gen ${strictGeneration} validation passed: National Dex #${firstDex}–#${lastDex}, ${expectedCount} entries, all with curated Russian/English factual clues.`);
}
if (!checkAssets) console.log("Asset file existence was not checked. Run npm run database:validate -- --assets after adding local media.");
