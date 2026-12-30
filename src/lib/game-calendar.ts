export const GAME_TIMEZONE = "Europe/Moscow";
export const DAILY_RESET_TIME = "00:00";

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function shiftDate(key: string, days: number) {
  const [year, month, day] = key.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return dateKey(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

function localDateTimeToUtc(key: string, hh: number, mm: number, timeZone: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  let guess = Date.UTC(year, month - 1, day, hh, mm, 0);
  for (let index = 0; index < 4; index += 1) {
    const parts = zonedParts(new Date(guess), timeZone);
    const represented = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const desired = Date.UTC(year, month - 1, day, hh, mm, 0);
    guess += desired - represented;
  }
  return new Date(guess);
}

/** The daily puzzle date changes at exactly 00:00 Europe/Moscow for every player. */
export function getPuzzleDate(now = new Date()): string {
  const parts = zonedParts(now, GAME_TIMEZONE);
  return dateKey(parts.year, parts.month, parts.day);
}

/** Returns the next Moscow midnight, regardless of the visitor's local timezone. */
export function getNextResetAt(now = new Date()): Date {
  const today = getPuzzleDate(now);
  return localDateTimeToUtc(shiftDate(today, 1), 0, 0, GAME_TIMEZONE);
}
