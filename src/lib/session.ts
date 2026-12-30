import { createHmac, timingSafeEqual } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { getPuzzleSecret } from "@/lib/daily";
import type { GameMode } from "@/types/pokemon";

export const SESSION_COOKIE = "dexday_session";
export interface ModeSession { guesses: string[]; solved: boolean }
export interface GameSession { date: string; modes: Partial<Record<GameMode, ModeSession>> }

export function newGameSession(date: string): GameSession {
  return { date, modes: {} };
}

export function getModeSession(session: GameSession, mode: GameMode): ModeSession {
  return session.modes[mode] ?? { guesses: [], solved: false };
}

function sign(value: string) {
  return createHmac("sha256", getPuzzleSecret()).update(value).digest("base64url");
}

export function encodeGameSession(session: GameSession): string {
  const payload = deflateRawSync(Buffer.from(JSON.stringify(session))).toString("base64url");
  return `${payload}.${sign(payload)}`;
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

export function readGameSession(request: Request): GameSession | null {
  const token = parseCookies(request.headers.get("cookie"))[SESSION_COOKIE];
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
    const parsed = JSON.parse(inflateRawSync(Buffer.from(payload, "base64url")).toString("utf8")) as GameSession;
    if (!parsed || typeof parsed.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(parsed.date) || typeof parsed.modes !== "object") return null;
    for (const mode of Object.keys(parsed.modes)) {
      const state = parsed.modes[mode as GameMode];
      if (!state || !Array.isArray(state.guesses) || state.guesses.some((id) => typeof id !== "string") || typeof state.solved !== "boolean") return null;
      if (state.guesses.length > 1200) return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function sessionCookieHeader(session: GameSession): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const value = encodeGameSession(session);
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=172800${secure}`;
}
