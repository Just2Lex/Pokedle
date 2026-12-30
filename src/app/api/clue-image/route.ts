import { NextResponse } from "next/server";
import { getDailyTargets, getPuzzleDate } from "@/lib/daily";
import { getEndlessTargets } from "@/lib/endless";
import { getPokemonAssetUrl } from "@/lib/pokemon-data";
import { loadImageAsset } from "@/lib/image-asset";
import { getModeSession, readGameSession } from "@/lib/session";
import { getEndlessModeSession, readEndlessSession } from "@/lib/endless-session";
import { createSilhouettePreview } from "@/lib/silhouette-image";
import type { GameMode } from "@/types/pokemon";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const imageHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
};

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const mode = url.searchParams.get("mode");
    const isEndless = mode?.startsWith("endless-") ?? false;

    let targetMode: GameMode;
    let target: Awaited<ReturnType<typeof getDailyTargets>>[GameMode];
    let incorrectAttempts = 0;
    let isSolved = false;
    let revealArtwork = false;
    let cacheKey: string;

    if (isEndless) {
      const round = Number(url.searchParams.get("round"));
      const endlessMode = mode === "endless-card" ? "card"
        : mode === "endless-silhouette" || mode === "endless-silhouette-reveal" ? "silhouette"
          : null;
      if (!Number.isSafeInteger(round) || round < 1 || !endlessMode) {
        return NextResponse.json({ error: "Изображение бесконечного режима недоступно." }, { status: 404 });
      }
      const session = readEndlessSession(request);
      if (!session || session.round !== round) {
        return NextResponse.json({ error: "Бесконечный раунд обновился." }, { status: 403 });
      }
      targetMode = endlessMode;
      const modeSession = getEndlessModeSession(session, targetMode);
      revealArtwork = mode === "endless-silhouette-reveal";
      if (revealArtwork && !modeSession.solved) {
        return NextResponse.json({ error: "Покемон откроется после правильного ответа." }, { status: 403 });
      }
      const targets = await getEndlessTargets(round);
      target = targets[targetMode];
      incorrectAttempts = modeSession.guesses.length;
      isSolved = modeSession.solved;
      cacheKey = `endless:${round}:${target.id}`;
    } else {
      const date = url.searchParams.get("date");
      if ((mode !== "card" && mode !== "silhouette" && mode !== "silhouette-reveal" && mode !== "classic-card") || date !== getPuzzleDate()) {
        return NextResponse.json({ error: "Изображение подсказки недоступно." }, { status: 404 });
      }
      const session = readGameSession(request);
      if (!session || session.date !== date) return NextResponse.json({ error: "Игровая сессия истекла." }, { status: 403 });
      if (mode === "classic-card" && (session.modes.classic?.guesses.length ?? 0) < 10) {
        return NextResponse.json({ error: "Эта подсказка откроется после 10 попыток." }, { status: 403 });
      }
      targetMode = mode === "classic-card" ? "classic" : mode === "silhouette-reveal" ? "silhouette" : mode;
      const targets = await getDailyTargets(date);
      target = targets[targetMode];
      const modeSession = mode === "silhouette" || mode === "silhouette-reveal" ? getModeSession(session, "silhouette") : null;
      revealArtwork = mode === "silhouette-reveal";
      if (revealArtwork && !modeSession?.solved) {
        return NextResponse.json({ error: "Покемон откроется после правильного ответа." }, { status: 403 });
      }
      incorrectAttempts = modeSession?.guesses.length ?? 0;
      isSolved = Boolean(modeSession?.solved);
      cacheKey = `${date}:${target.id}`;
    }

    const isSilhouetteMode = targetMode === "silhouette";
    const assetKind = isSilhouetteMode ? "silhouette" : "card";
    if (assetKind === "card" && !target.assets.card) {
      return NextResponse.json({ error: "Для этого покемона пока нет настоящей карточки TCG." }, { status: 404 });
    }

    const image = await loadImageAsset(getPokemonAssetUrl(target, assetKind));
    if (isSilhouetteMode) {
      const preview = await createSilhouettePreview(
        image.bytes,
        incorrectAttempts,
        revealArtwork || isSolved,
        cacheKey,
        revealArtwork,
      );
      return new NextResponse(new Uint8Array(preview), {
        headers: {
          ...imageHeaders,
          "Content-Type": "image/webp",
          "Content-Disposition": `inline; filename="${revealArtwork ? "pokemon-reveal" : "silhouette-preview"}.webp"`,
        },
      });
    }

    const responseBody = new ArrayBuffer(image.bytes.byteLength);
    new Uint8Array(responseBody).set(image.bytes);
    return new NextResponse(responseBody, { headers: { ...imageHeaders, "Content-Type": image.contentType } });
  } catch (error) {
    console.error("GET /api/clue-image failed", error);
    return NextResponse.json({ error: "Не удалось загрузить изображение подсказки." }, { status: 503 });
  }
}
