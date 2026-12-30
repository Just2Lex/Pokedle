import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const canonicalDatabase = path.join(root, "database", "pokemon.json");
await stat(canonicalDatabase).catch(() => {
  throw new Error("database/pokemon.json was not found. Refusing to remove legacy folders until the new database exists.");
});

const expected = new Map([
  ["data", new Set(["pokemon.json"])],
  ["pokemon-game-data", new Set([
    "README.md",
    "assets/pokemon/.gitkeep",
    "data/colors.json",
    "data/habitats.json",
    "data/pokemon.json",
    "data/types.json",
    "package.json",
    "schema/pokemon.schema.json",
    "scripts/sync-pokemon.mjs",
    "scripts/validate-data.mjs",
  ])],
  ["public/data-assets", new Set(["pokemon/.gitkeep"])],
]);

async function collectFiles(directory, prefix = "") {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relative = path.posix.join(prefix, entry.name);
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(absolute, relative));
    else files.push(relative);
  }
  return files;
}

for (const [relativeDirectory, approvedFiles] of expected) {
  const absoluteDirectory = path.join(root, relativeDirectory);
  let files;
  try { files = await collectFiles(absoluteDirectory); }
  catch (error) {
    if (error?.code === "ENOENT") continue;
    throw error;
  }
  const unexpected = files.filter((file) => !approvedFiles.has(file));
  if (unexpected.length) {
    console.error(`Keeping ${relativeDirectory}/ because it contains files not in the original generated scaffold:`);
    for (const file of unexpected) console.error(`  - ${file}`);
    continue;
  }
  await rm(absoluteDirectory, { recursive: true, force: true });
  console.log(`Removed legacy ${relativeDirectory}/`);
}

console.log("Done. The canonical Pokémon catalog is database/pokemon.json.");
