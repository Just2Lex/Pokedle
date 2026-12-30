import { NextResponse } from "next/server";
import { getEndlessSolution, getEndlessTargets } from "@/lib/endless";
import { compareClassic } from "@/lib/game-logic";
import { getPokemonCatalog } from "@/lib/pokemon-data";
import { endlessSessionCookieHeader, getEndlessModeSession, readEndlessSession } from "@/lib/endless-session";
import { isValidMode } from "@/lib/daily";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { mode?: unknown; pokemonId?: unknown; round?: unknown; partialTypes?: unknown };
    if (!isValidMode(body.mode) || typeof body.pokemonId !== "string" || !Number.isSafeInteger(body.round) || Number(body.round) < 1) {
      return NextResponse.json({ error: "Некорректный запрос." }, { status: 400 });
    }

    let session = readEndlessSession(request);
    if (!session || session.round !== body.round) {
      return NextResponse.json({ error: "Бесконечный раунд обновился. Загрузите актуальное состояние.", stale: true }, { status: 409 });
    }

    const mode = body.mode;
    const modeState = getEndlessModeSession(session, mode);
    if (modeState.solved) return NextResponse.json({ error: "Этот режим уже завершён в текущем раунде." }, { status: 409 });
    if (modeState.guesses.includes(body.pokemonId)) return NextResponse.json({ error: "Этот покемон уже использован в текущем режиме." }, { status: 409 });

    const [catalog, targets] = await Promise.all([getPokemonCatalog(), getEndlessTargets(session.round)]);
    const guess = catalog.find((entry) => entry.id === body.pokemonId);
    if (!guess) return NextResponse.json({ error: "Такого покемона нет в текущем игровом наборе." }, { status: 400 });

    const target = targets[mode];
    const correct = guess.id === target.id;
    session = {
      ...session,
      modes: {
        ...session.modes,
        [mode]: { guesses: [...modeState.guesses, guess.id], solved: correct },
      },
    };

    const response = NextResponse.json({
      correct,
      ...(mode === "classic" ? {
        feedback: {
          pokemon: { id: guess.id, name: guess.name, iconUrl: `/api/pokemon-image?id=${guess.id}&kind=icon` },
          fields: compareClassic(guess, target, body.partialTypes !== false),
        },
      } : {}),
      ...(correct ? { solution: getEndlessSolution(target) } : {}),
    }, { headers: { "Cache-Control": "no-store" } });
    response.headers.set("Set-Cookie", endlessSessionCookieHeader(session));
    return response;
  } catch (error) {
    console.error("POST /api/endless/guess failed", error);
    return NextResponse.json({ error: "Не удалось проверить ответ." }, { status: 503 });
  }
}
