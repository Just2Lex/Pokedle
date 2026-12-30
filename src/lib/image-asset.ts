import { readFile } from "node:fs/promises";
import path from "node:path";
import { extname } from "node:path";

export interface ImageAsset {
  bytes: Uint8Array;
  contentType: string;
}

function allowedRemoteHost(hostname: string): boolean {
  const configured = [process.env.POKEMON_ASSET_BASE_URL, process.env.POKEMON_DATA_URL]
    .filter(Boolean)
    .flatMap((value) => {
      try { return [new URL(value as string).hostname]; } catch { return []; }
    });
  const extraHosts = (process.env.POKEMON_EXTRA_ASSET_HOSTS || "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  return [
    "raw.githubusercontent.com", "cdn.jsdelivr.net", "assets.tcgdex.net",
    "assets.pokemon.com", "images.pokemon.com", "www.pokemon.com", "press.pokemon.com", "images.pokemontcg.io",
    ...configured, ...extraHosts,
  ].includes(hostname.toLowerCase());
}

export async function loadImageAsset(url: string): Promise<ImageAsset> {
  if (url.startsWith("/database-assets/")) {
    const root = path.resolve(process.cwd(), "database");
    const target = path.resolve(root, url.slice("/database-assets/".length));
    if (!target.startsWith(`${root}${path.sep}`)) throw new Error("Invalid local database asset path.");
    const bytes = await readFile(target);
    const extension = extname(target).toLowerCase();
    const contentType = extension === ".png" ? "image/png"
      : extension === ".jpg" || extension === ".jpeg" ? "image/jpeg"
      : extension === ".gif" ? "image/gif"
      : extension === ".avif" ? "image/avif"
      : extension === ".svg" ? "image/svg+xml"
      : extension === ".webp" ? "image/webp"
      : "application/octet-stream";
    return { bytes, contentType };
  }


  const remote = new URL(url);
  if (remote.protocol !== "https:" || !allowedRemoteHost(remote.hostname)) {
    throw new Error("Untrusted Pokémon image host.");
  }
  const headers: Record<string, string> = {};
  const privateToken = process.env.POKEMON_DATA_TOKEN?.trim();
  if (privateToken && remote.hostname === "raw.githubusercontent.com") {
    headers.Authorization = `Bearer ${privateToken}`;
  }
  const response = await fetch(remote, {
    cache: "force-cache",
    headers,
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Pokémon image returned ${response.status}.`);
  const finalUrl = new URL(response.url);
  if (finalUrl.protocol !== "https:" || !allowedRemoteHost(finalUrl.hostname)) {
    throw new Error("Pokémon image redirected to an untrusted host.");
  }
  const contentType = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!contentType.startsWith("image/")) throw new Error("Pokémon asset is not an image.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > 8 * 1024 * 1024) throw new Error("Pokémon image is too large.");
  return { bytes, contentType };
}
