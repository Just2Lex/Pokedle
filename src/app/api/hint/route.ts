import { NextResponse } from "next/server";
import { getDailyTargets, getPuzzleDate, isValidMode } from "@/lib/daily";
import { getModeSession, readGameSession, sessionCookieHeader } from "@/lib/session";
import type { GameMode, ModeHint } from "@/types/pokemon";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HINT_UNLOCK_ATTEMPTS: Record<1 | 2, number> = { 1: 4, 2: 7 };

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const date = url.searchParams.get("date");
    const modeValue = url.searchParams.get("mode");
    const levelValue = Number(url.searchParams.get("level"));

    if (date !== getPuzzleDate()) {
      return NextResponse.json({ error: "День игры обновился." }, { status: 409 });
    }
    if (!isValidMode(modeValue) || (levelValue !== 1 && levelValue !== 2)) {
      return NextResponse.json({ error: "Некорректный запрос подсказки." }, { status: 400 });
    }

    const mode = modeValue as GameMode;
    const level = levelValue as 1 | 2;
    const session = readGameSession(request);
    if (!session || session.date !== date) {
      return NextResponse.json({ error: "Игровая сессия истекла." }, { status: 403 });
    }

    const modeSession = getModeSession(session, mode);
    if (modeSession.solved) {
      return NextResponse.json({ error: "Это задание уже завершено." }, { status: 409 });
    }

    const requiredAttempts = HINT_UNLOCK_ATTEMPTS[level];
    if (modeSession.guesses.length < requiredAttempts) {
      return NextResponse.json({
        error: level === 1
          ? "Первая подсказка откроется после 4 неудачных попыток."
          : "Вторая подсказка откроется после 7 неудачных попыток.",
        requiredAttempts,
        attempts: modeSession.guesses.length,
      }, { status: 403 });
    }

    const target = (await getDailyTargets(date))[mode];
    const hint: ModeHint = level === 1
      ? {
          level: 1,
          type1: target.type1,
          generation: target.generation,
        }
      : {
          level: 2,
          type1: target.type1,
          generation: target.generation,
          type2: target.type2,
          habitat: target.habitat,
          colors: target.colors,
        };

    const response = NextResponse.json({ hint }, { headers: { "Cache-Control": "no-store" } });
    response.headers.set("Set-Cookie", sessionCookieHeader(session));
    return response;
  } catch (error) {
    console.error("GET /api/hint failed", error);
    return NextResponse.json({ error: "Подсказка пока недоступна." }, { status: 503 });
  }
}
