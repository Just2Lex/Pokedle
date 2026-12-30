import { NextResponse } from "next/server";
import { getEndlessTargets } from "@/lib/endless";
import { getEndlessModeSession, endlessSessionCookieHeader, readEndlessSession } from "@/lib/endless-session";
import { isValidMode } from "@/lib/daily";
import type { GameMode, ModeHint } from "@/types/pokemon";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HINT_UNLOCK_ATTEMPTS: Record<1 | 2, number> = { 1: 4, 2: 7 };

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const round = Number(url.searchParams.get("round"));
    const modeValue = url.searchParams.get("mode");
    const levelValue = Number(url.searchParams.get("level"));
    if (!Number.isSafeInteger(round) || round < 1 || !isValidMode(modeValue) || (levelValue !== 1 && levelValue !== 2)) {
      return NextResponse.json({ error: "Некорректный запрос подсказки." }, { status: 400 });
    }

    const session = readEndlessSession(request);
    if (!session || session.round !== round) {
      return NextResponse.json({ error: "Бесконечный раунд обновился." }, { status: 409 });
    }
    const mode = modeValue as GameMode;
    const modeSession = getEndlessModeSession(session, mode);
    if (modeSession.solved) return NextResponse.json({ error: "Этот режим уже завершён." }, { status: 409 });

    const requiredAttempts = HINT_UNLOCK_ATTEMPTS[levelValue];
    if (modeSession.guesses.length < requiredAttempts) {
      return NextResponse.json({
        error: levelValue === 1 ? "Первая подсказка откроется после 4 неудачных попыток." : "Вторая подсказка откроется после 7 неудачных попыток.",
        requiredAttempts,
        attempts: modeSession.guesses.length,
      }, { status: 403 });
    }

    const target = (await getEndlessTargets(round))[mode];
    const hint: ModeHint = levelValue === 1
      ? { level: 1, type1: target.type1, generation: target.generation }
      : { level: 2, type1: target.type1, generation: target.generation, type2: target.type2, habitat: target.habitat, colors: target.colors };

    const response = NextResponse.json({ hint }, { headers: { "Cache-Control": "no-store" } });
    response.headers.set("Set-Cookie", endlessSessionCookieHeader(session));
    return response;
  } catch (error) {
    console.error("GET /api/endless/hint failed", error);
    return NextResponse.json({ error: "Подсказка пока недоступна." }, { status: 503 });
  }
}
