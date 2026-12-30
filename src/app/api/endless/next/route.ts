import { NextResponse } from "next/server";
import { ENDLESS_MODES, getEndlessPuzzlePayload, getEndlessTargets } from "@/lib/endless";
import { endlessSessionCookieHeader, getEndlessModeSession, newEndlessSession, readEndlessSession } from "@/lib/endless-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { round?: unknown; language?: unknown };
    if (!Number.isSafeInteger(body.round) || Number(body.round) < 1 || (body.language !== "ru" && body.language !== "en")) {
      return NextResponse.json({ error: "Некорректный запрос следующего раунда." }, { status: 400 });
    }

    const current = readEndlessSession(request);
    if (!current || current.round !== body.round) {
      return NextResponse.json({ error: "Бесконечный раунд обновился. Загрузите актуальное состояние.", stale: true }, { status: 409 });
    }
    const allSolved = ENDLESS_MODES.every((mode) => getEndlessModeSession(current, mode).solved);
    if (!allSolved) {
      return NextResponse.json({ error: "Сначала разгадайте все четыре режима текущего раунда." }, { status: 409 });
    }

    const next = newEndlessSession(current.round + 1);
    const targets = await getEndlessTargets(next.round);
    const payload = await getEndlessPuzzlePayload(next.round, body.language, targets);
    const response = NextResponse.json({ ...payload, modes: Object.fromEntries(ENDLESS_MODES.map((mode) => [mode, { guesses: [], solved: false }])) }, {
      headers: { "Cache-Control": "no-store" },
    });
    // The target set is validated before committing the new round cookie.
    response.headers.set("Set-Cookie", endlessSessionCookieHeader(next));
    return response;
  } catch (error) {
    console.error("POST /api/endless/next failed", error);
    return NextResponse.json({ error: "Не удалось начать следующий раунд." }, { status: 503 });
  }
}
