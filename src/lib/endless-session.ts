import { createHmac, timingSafeEqual } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { getPuzzleSecret } from "@/lib/daily";
import type { GameMode } from "@/types/pokemon";

export const ENDLESS_SESSION_COOKIE = "pokedle_endless_session";
export interface EndlessModeSession { guesses: string[]; solved: boolean }
export interface EndlessGameSession {
  round: number;
  modes: Partial<Record<GameMode, EndlessModeSession>>;
}

export function newEndlessSession(round = 1): EndlessGameSession {
  return { round, modes: {} };
}

export function getEndlessModeSession(session: EndlessGameSession, mode: GameMode): EndlessModeSession {
  return session.modes[mode] ?? { guesses: [], solved: false };
}

function sign(value: string) {
  return createHmac("sha256", getPuzzleSecret()).update(value).digest("base64url");
}

function parseCookies(header: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of (header || "").split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) result[key] = value;
  }
  return result;
}

export function encodeEndlessSession(session: EndlessGameSession): string {
  const payload = deflateRawSync(Buffer.from(JSON.stringify(session))).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readEndlessSession(request: Request): EndlessGameSession | null {
  const token = parseCookies(request.headers.get("cookie"))[ENDLESS_SESSION_COOKIE];
  if (!token) return null;
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const payload = token.slice(0, separator);
  const providedSignature = token.slice(separator + 1);
  const expectedSignature = sign(payload);
  const provided = Buffer.from(providedSignature);
  const expected = Buffer.from(expectedSignature);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;

  try {
    const parsed = JSON.parse(inflateRawSync(Buffer.from(payload, "base64url")).toString("utf8")) as EndlessGameSession;
    if (!parsed || !Number.isSafeInteger(parsed.round) || parsed.round < 1 || !parsed.modes || typeof parsed.modes !== "object") return null;
    for (const [mode, state] of Object.entries(parsed.modes)) {
      if (!["classic", "card", "description", "silhouette"].includes(mode)) return null;
      if (!state || !Array.isArray(state.guesses) || state.guesses.some((id) => typeof id !== "string") || typeof state.solved !== "boolean") return null;
      if (state.guesses.length > 1200) return null;
      if (new Set(state.guesses).size !== state.guesses.length) return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function endlessSessionCookieHeader(session: EndlessGameSession): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const value = encodeEndlessSession(session);
  return `${ENDLESS_SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`;
}
