import { NextResponse } from "next/server";
import { getDailyTargets, getPuzzleDate, isValidMode } from "@/lib/daily";
import { compareClassic } from "@/lib/game-logic";
import { getPokemonCatalog } from "@/lib/pokemon-data";
import { getModeSession, newGameSession, readGameSession, sessionCookieHeader } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { mode?: unknown; pokemonId?: unknown; puzzleDate?: unknown; partialTypes?: unknown };
    if (!isValidMode(body.mode) || typeof body.pokemonId !== "string" || typeof body.puzzleDate !== "string") {
      return NextResponse.json({ error: "Некорректный запрос." }, { status: 400 });
    }
    const currentDate = getPuzzleDate();
    let session = readGameSession(request);
    if (body.puzzleDate !== currentDate) {
      const response = NextResponse.json({ error: "День игры обновился. Загрузите новые задания.", stale: true }, { status: 409 });
      response.headers.set("Set-Cookie", sessionCookieHeader(newGameSession(currentDate)));
      return response;
    }
    if (!session || session.date !== currentDate) {
      return NextResponse.json({ error: "Игровая сессия истекла. Обнови страницу.", stale: true }, { status: 403 });
    }

    const modeState = getModeSession(session, body.mode);
    if (modeState.solved) return NextResponse.json({ error: "Это задание уже завершено." }, { status: 409 });
    if (modeState.guesses.includes(body.pokemonId)) return NextResponse.json({ error: "Этот покемон уже использован." }, { status: 409 });

    const catalog = await getPokemonCatalog();
    const guess = catalog.find((entry) => entry.id === body.pokemonId);
    if (!guess) return NextResponse.json({ error: "Такого покемона нет в текущем игровом наборе." }, { status: 400 });

    const target = (await getDailyTargets(currentDate))[body.mode];
    const correct = guess.id === target.id;
    const updatedState = { guesses: [...modeState.guesses, guess.id], solved: correct };
    session = { ...session, modes: { ...session.modes, [body.mode]: updatedState } };
    const response = NextResponse.json({
      correct,
      ...(body.mode === "classic" ? {
        feedback: {
          pokemon: { id: guess.id, name: guess.name, iconUrl: `/api/pokemon-image?id=${guess.id}&kind=icon` },
          fields: compareClassic(guess, target, body.partialTypes !== false),
        },
      } : {}),
      ...(correct ? {
        solution: {
          id: target.id,
          nationalDex: target.nationalDex,
          name: target.name,
          iconUrl: `/api/pokemon-image?id=${target.id}&kind=icon`,
          artworkUrl: `/api/pokemon-image?id=${target.id}&kind=artwork`,
        },
      } : {}),
    });
    response.headers.set("Set-Cookie", sessionCookieHeader(session));
    return response;
  } catch (error) {
    console.error("POST /api/guess failed", error);
    return NextResponse.json({ error: "Не удалось проверить ответ." }, { status: 503 });
  }
}
