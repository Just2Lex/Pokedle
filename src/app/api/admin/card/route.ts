import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isManualCardEditingEnabled } from "@/lib/daily";
import { loadImageAsset } from "@/lib/image-asset";
import { setPokemonCardImage } from "@/lib/pokemon-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isManualCardEditingEnabled()) {
    return NextResponse.json({ error: "Ручное редактирование доступно локально или на собственном сервере с ENABLE_MANUAL_CARD_EDIT=true. Удалённый каталог и Vercel не поддерживают запись в локальную базу." }, { status: 404 });
  }

  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Cross-site requests are blocked." }, { status: 403 });
  }
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) {
        return NextResponse.json({ error: "Cross-origin requests are blocked." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
  }

  try {
    const body = await request.json() as { pokemonId?: unknown; imageUrl?: unknown; adminToken?: unknown };
    if (process.env.NODE_ENV === "production") {
      const expectedToken = process.env.MANUAL_CARD_EDIT_TOKEN ?? "";
      const providedToken = typeof body.adminToken === "string" ? body.adminToken : "";
      const expectedBytes = Buffer.from(expectedToken);
      const providedBytes = Buffer.from(providedToken);
      if (!expectedBytes.length || expectedBytes.length !== providedBytes.length || !timingSafeEqual(expectedBytes, providedBytes)) {
        return NextResponse.json({ error: "Неверный ключ администратора." }, { status: 403 });
      }
    }
    if (typeof body.pokemonId !== "string" || !/^\d{4}$/.test(body.pokemonId)) {
      return NextResponse.json({ error: "Выбери покемона из списка." }, { status: 400 });
    }
    if (typeof body.imageUrl !== "string" || body.imageUrl.length > 2048) {
      return NextResponse.json({ error: "Вставь прямую HTTPS-ссылку на изображение карточки." }, { status: 400 });
    }

    let imageUrl: URL;
    try { imageUrl = new URL(body.imageUrl.trim()); } catch {
      return NextResponse.json({ error: "Некорректная ссылка на изображение." }, { status: 400 });
    }
    if (imageUrl.protocol !== "https:" || imageUrl.username || imageUrl.password) {
      return NextResponse.json({ error: "Ссылка должна использовать HTTPS и не содержать учётных данных." }, { status: 400 });
    }

    // Fetch and validate the actual image before writing its URL into the catalog.
    const image = await loadImageAsset(imageUrl.toString());
    if (!image.contentType.startsWith("image/")) {
      return NextResponse.json({ error: "Ссылка должна вести непосредственно на файл изображения, а не на HTML-страницу." }, { status: 400 });
    }

    const pokemon = await setPokemonCardImage(body.pokemonId, imageUrl.toString());
    return NextResponse.json({
      ok: true,
      pokemon: { id: pokemon.id, name: pokemon.name, card: pokemon.assets.card },
      message: `Карточка ${pokemon.name.en} сохранена в database/pokemon.json.`,
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("POST /api/admin/card failed", error);
    const message = error instanceof Error ? error.message : "Не удалось сохранить карточку.";
    const status = /untrusted|not an image|image returned|too large/i.test(message) ? 400 : 500;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
