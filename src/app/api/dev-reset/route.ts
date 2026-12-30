import { NextResponse } from "next/server";
import { getPuzzleDate, isTestResetEnabled } from "@/lib/daily";
import { newGameSession, sessionCookieHeader } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isTestResetEnabled()) {
    return NextResponse.json({ error: "Тестовый сброс отключён." }, { status: 404 });
  }

  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Cross-site reset requests are blocked." }, { status: 403 });
  }

  const date = getPuzzleDate();
  const response = NextResponse.json(
    { ok: true, date, message: "Сегодняшний прогресс сброшен. Ежедневные ответы не менялись." },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
  response.headers.set("Set-Cookie", sessionCookieHeader(newGameSession(date)));
  return response;
}
