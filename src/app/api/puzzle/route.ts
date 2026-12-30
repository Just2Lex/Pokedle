import { NextResponse } from "next/server";
import { getPuzzleDate, getPuzzlePayload } from "@/lib/daily";
import { newGameSession, readGameSession, sessionCookieHeader } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const language = url.searchParams.get("language") === "en" ? "en" : "ru";
    const date = getPuzzleDate();
    const existing = readGameSession(request);
    const session = existing?.date === date ? existing : newGameSession(date);
    const response = NextResponse.json(await getPuzzlePayload(language), {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
    response.headers.set("Set-Cookie", sessionCookieHeader(session));
    return response;
  } catch (error) {
    console.error("GET /api/puzzle failed", error);
    return NextResponse.json({ error: "Не удалось загрузить ежедневные задания." }, { status: 503 });
  }
}
