import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_RESET_TIME, GAME_TIMEZONE, getNextResetAt, getPuzzleDate } from "../src/lib/game-calendar.ts";

test("daily reset timezone is fixed to Moscow midnight", () => {
  assert.equal(GAME_TIMEZONE, "Europe/Moscow");
  assert.equal(DAILY_RESET_TIME, "00:00");
});

test("the puzzle date changes at 00:00 Moscow, not at UTC midnight", () => {
  assert.equal(getPuzzleDate(new Date("2026-12-06T20:59:59.000Z")), "2026-12-06");
  assert.equal(getPuzzleDate(new Date("2026-12-06T21:00:00.000Z")), "2026-12-07");
});

test("the next reset is the next Moscow midnight in UTC", () => {
  assert.equal(getNextResetAt(new Date("2026-12-06T20:59:59.000Z")).toISOString(), "2026-12-06T21:00:00.000Z");
  assert.equal(getNextResetAt(new Date("2026-12-06T21:00:00.000Z")).toISOString(), "2026-12-07T21:00:00.000Z");
});
