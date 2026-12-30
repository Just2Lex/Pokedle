import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databaseRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogFile = path.join(databaseRoot, "pokemon.json");
const templateFile = path.join(databaseRoot, "manual-card-links.json");
const catalog = JSON.parse(await readFile(catalogFile, "utf8"));
const template = JSON.parse(await readFile(templateFile, "utf8"));
if (!Array.isArray(catalog) || !Array.isArray(template.cards)) throw new Error("Invalid Pokémon catalogue or manual-card-links.json.");
const byDex = new Map(catalog.map((pokemon) => [pokemon.nationalDex, pokemon]));
let imported = 0;
let skipped = 0;
const problems = [];
for (const row of template.cards) {
  const pokemon = byDex.get(Number(row.nationalDex));
  if (!pokemon) { problems.push(`#${row.nationalDex}: Pokémon not found in pokemon.json`); continue; }
  const image = typeof row.cardImageUrl === "string" ? row.cardImageUrl.trim() : "";
  if (!image) { skipped += 1; continue; }
  if (!/^https:\/\//i.test(image) && !/^\/database-assets\/cards\/[a-zA-Z0-9._/-]+$/.test(image)) {
    problems.push(`#${row.nationalDex} ${pokemon.name.en}: cardImageUrl must be an HTTPS image URL or /database-assets/cards/... path`);
    continue;
  }
  if (row.tcgCardId !== null && row.tcgCardId !== undefined && (typeof row.tcgCardId !== "string" || !row.tcgCardId.trim())) {
    problems.push(`#${row.nationalDex} ${pokemon.name.en}: tcgCardId must be a non-empty string or null`);
    continue;
  }
  if (typeof row.cardPageUrl === "string" && row.cardPageUrl.trim() && !row.cardPageUrl.trim().startsWith("https://")) {
    problems.push(`#${row.nationalDex} ${pokemon.name.en}: cardPageUrl must use HTTPS`);
    continue;
  }
  pokemon.assets.card = image;
  pokemon.assets.tcgCardId = row.tcgCardId || null;
  const pageUrl = typeof row.cardPageUrl === "string" ? row.cardPageUrl.trim() : "";
  const sourceUrl = pageUrl || image;
  let isOfficialPokemon = false;
  try { isOfficialPokemon = ["www.pokemon.com", "assets.pokemon.com", "images.pokemon.com", "press.pokemon.com"].includes(new URL(sourceUrl).hostname); } catch { /* local asset path */ }
  pokemon.assets.cardSource = isOfficialPokemon ? "Pokemon.com" : "manual";
  pokemon.assets.cardPageUrl = pageUrl || null;
  imported += 1;
}
if (problems.length) {
  console.error("Manual card import stopped because some entries are invalid:");
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
await writeFile(catalogFile, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
const generationSummary = [...new Set(catalog.map((pokemon) => pokemon.generation))].sort((a, b) => a - b).map((generation) => {
  const entries = catalog.filter((pokemon) => pokemon.generation === generation);
  return `Gen ${generation}: ${entries.filter((pokemon) => Boolean(pokemon.assets.card)).length}/${entries.length}`;
});
const withCards = catalog.filter((pokemon) => Boolean(pokemon.assets.card)).length;
console.log(`Imported ${imported} manual card image URL(s).`);
console.log(`Skipped ${skipped} empty template row(s).`);
console.log(`Card coverage by generation: ${generationSummary.join("; ")}.`);
console.log(`Total catalog card images: ${withCards}/${catalog.length}.`);
