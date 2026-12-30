import { NextResponse } from "next/server";
import { getPokemonAssetUrl, getPokemonCatalog } from "@/lib/pokemon-data";
import { loadImageAsset } from "@/lib/image-asset";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id") || "";
    const kind = url.searchParams.get("kind") === "artwork" ? "artwork" : "icon";
    if (!/^\d{4}$/.test(id)) return NextResponse.json({ error: "Invalid Pokémon ID." }, { status: 400 });
    const catalog = await getPokemonCatalog();
    const pokemon = catalog.find((entry) => entry.id === id);
    if (!pokemon) return NextResponse.json({ error: "Pokémon not found." }, { status: 404 });
    const image = await loadImageAsset(getPokemonAssetUrl(pokemon, kind));
    // Materialize a standalone ArrayBuffer for NextResponse's BodyInit type.
    const responseBody = new ArrayBuffer(image.bytes.byteLength);
    new Uint8Array(responseBody).set(image.bytes);
    return new NextResponse(responseBody, {
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/pokemon-image failed", error);
    return NextResponse.json({ error: "Pokémon image unavailable." }, { status: 503 });
  }
}
