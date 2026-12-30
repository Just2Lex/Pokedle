import { NextResponse } from "next/server";
import { ENDLESS_MODES, getEndlessPuzzlePayload, getEndlessSolution, getEndlessTargets, isValidEndlessLanguage } from "@/lib/endless";
import { getPokemonCatalog } from "@/lib/pokemon-data";
import { getEndlessModeSession, endlessSessionCookieHeader, newEndlessSession, readEndlessSession } from "@/lib/endless-session";
import type { GameMode } from "@/types/pokemon";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const languageValue = url.searchParams.get("language");
    const language = isValidEndlessLanguage(languageValue) ? languageValue : "ru";
    const existing = readEndlessSession(request);
    const session = existing ?? newEndlessSession(1);
    const [targets, catalog] = await Promise.all([
      getEndlessTargets(session.round),
      getPokemonCatalog(),
    ]);
    const payload = await getEndlessPuzzlePayload(session.round, language, targets);

    const modes = {} as Record<GameMode, { guesses: string[]; solved: boolean; solution?: ReturnType<typeof getEndlessSolution> }>;
    for (const mode of ENDLESS_MODES) {
      const state = getEndlessModeSession(session, mode);
      modes[mode] = {
        guesses: [...state.guesses],
        solved: state.solved,
        ...(state.solved ? { solution: getEndlessSolution(targets[mode]) } : {}),
      };
      // Reject a stale cookie if its guesses no longer exist in the active catalog.
      if (state.guesses.some((id) => !catalog.some((pokemon) => pokemon.id === id))) {
        throw new Error("Endless session contains a Pokémon that is not present in the current catalog.");
      }
    }

    const response = NextResponse.json({ ...payload, modes }, { headers: { "Cache-Control": "no-store" } });
    response.headers.set("Set-Cookie", endlessSessionCookieHeader(session));
    return response;
  } catch (error) {
    console.error("GET /api/endless failed", error);
    return NextResponse.json({ error: "Не удалось загрузить бесконечный режим." }, { status: 503 });
  }
}
