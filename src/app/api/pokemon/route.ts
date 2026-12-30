import { NextResponse } from "next/server";
import { getPokemonCatalog, toPokemonOption } from "@/lib/pokemon-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const catalog = await getPokemonCatalog();
    const pokemon = catalog.map(toPokemonOption);
    return NextResponse.json({ pokemon }, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=600" } });
  } catch (error) {
    console.error("GET /api/pokemon failed", error);
    return NextResponse.json({ error: "Каталог покемонов временно недоступен." }, { status: 503 });
  }
}
