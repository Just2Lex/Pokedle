import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entries = JSON.parse(await readFile(path.join(root, "data", "pokemon.json"), "utf8"));
const allowedTypes = new Set(JSON.parse(await readFile(path.join(root, "data", "types.json"), "utf8")));
const allowedHabitats = new Set(JSON.parse(await readFile(path.join(root, "data", "habitats.json"), "utf8")));
const allowedColors = new Set(JSON.parse(await readFile(path.join(root, "data", "colors.json"), "utf8")));
const checkAssets = process.argv.includes("--assets");
if (!Array.isArray(entries) || entries.length < 4) throw new Error("pokemon.json must contain at least four entries.");
const ids = new Set();
const dex = new Set();
for (const p of entries) {
  if (!/^\d{4}$/.test(p.id) || ids.has(p.id)) throw new Error(`Invalid or duplicate id: ${p.id}`);
  if (!Number.isInteger(p.nationalDex) || dex.has(p.nationalDex)) throw new Error(`Invalid or duplicate nationalDex: ${p.nationalDex}`);
  ids.add(p.id); dex.add(p.nationalDex);
  if (Number(p.id) !== p.nationalDex) throw new Error(`${p.id}: id must match nationalDex.`);
  if (!allowedTypes.has(p.type1) || (p.type2 !== null && !allowedTypes.has(p.type2))) throw new Error(`${p.id}: unknown Pokémon type.`);
  if (!allowedHabitats.has(p.habitat)) throw new Error(`${p.id}: unknown habitat.`);
  if (p.colors.some((color) => !allowedColors.has(color)) || new Set(p.colors).size !== p.colors.length) throw new Error(`${p.id}: unknown or duplicate color.`);
  if (!Number.isInteger(p.evolutionStage) || p.evolutionStage < 1 || !p.evolutionLineId) throw new Error(`${p.id}: invalid evolution metadata.`);
  if (!Number.isInteger(p.generation) || p.generation < 1 || p.generation > 9) throw new Error(`${p.id}: invalid generation.`);
  if (p.ability !== undefined && p.ability !== null && typeof p.ability !== "string") throw new Error(`${p.id}: invalid ability.`);
  if (!p.name?.ru || !p.name?.en || !p.type1 || !p.habitat || !Array.isArray(p.colors) || !p.colors.length) throw new Error(`${p.id}: missing name/type/habitat/colors.`);
  if (!Number.isFinite(p.heightM) || p.heightM <= 0 || !Number.isFinite(p.weightKg) || p.weightKg <= 0) throw new Error(`${p.id}: invalid height/weight.`);
  if (!p.assets?.icon || !p.assets?.silhouette || !p.assets?.card || !p.quote?.ru || !p.quote?.en) throw new Error(`${p.id}: missing assets or descriptions.`);
  if (checkAssets) {
    for (const kind of ["icon", "silhouette", "card"]) {
      const asset = p.assets[kind];
      if (/^https?:\/\//i.test(asset)) continue;
      try { await access(path.join(root, asset)); } catch { throw new Error(`${p.id}: missing ${asset}`); }
    }
  }
}
console.log(`✓ ${entries.length} Pokémon validated.`);
