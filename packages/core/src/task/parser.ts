import { parsePriority } from "./priority";
import { parseRecurrence } from "./recurrence";
import type { TaskDraft } from "./types";

/**
 * Task parser (Sprint 2.5). Turns a free-text capture into a structured task
 * draft — deterministically, no AI. Extracts title, description, urls, estimate,
 * due hint, priority hint and recurrence hint. The user always confirms the
 * draft before it becomes a real task.
 */

const WEEKDAY_ABBR: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

/** Whole weekday words only ("sat", "saturday") — never the start of another word ("money", "sunscreen"). */
const WEEKDAY_RE = /\b(mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?\b/;

const URL_RE = /https?:\/\/[^\s]+/gi;
const DURATION_RE = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h)\b|(\d+)\s*(minutes?|mins?|m)\b/gi;

/** Phrases stripped from the title once their meaning is captured. */
const STRIP_RES: RegExp[] = [
  URL_RE,
  /\b(every\s+\d+\s+(?:day|week|month|year)s?)\b/gi,
  /\b(daily|weekly|monthly|yearly|annually)\b/gi,
  /\bevery\s+(?:day|week|month|year|mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/gi,
  /\b(urgent|asap|important|high priority|low priority|high-priority|low-priority)\b/gi,
  /!{2,}/g,
  /\b(today|tonight|tomorrow|this\s+(?:morning|afternoon|evening)|next\s+week|next\s+month)\b/gi,
  /\b(this|next)\s+(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/gi,
  /\bon\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi,
  /\bin\s+\d+\s+days?\b/gi,
  /\b(tomorrow|this|next)?\s*(morning|afternoon|evening)\b/gi,
  /\b\d+(?:\.\d+)?\s*(?:hours?|hrs?|h|minutes?|mins?|m)\b/gi,
];

function extractUrls(text: string): string[] {
  return text.match(URL_RE) ?? [];
}

/** Total estimated minutes from any duration mentions, or null. */
export function parseDuration(text: string): number | null {
  let total = 0;
  let found = false;
  for (const m of text.matchAll(DURATION_RE)) {
    found = true;
    if (m[1]) total += Math.round(parseFloat(m[1]) * 60);
    else if (m[3]) total += parseInt(m[3], 10);
  }
  return found ? total : null;
}

function partOfDayHour(text: string): number {
  const t = text.toLowerCase();
  if (/morning/.test(t)) return 9;
  if (/afternoon/.test(t)) return 14;
  if (/evening|tonight/.test(t)) return 19;
  return 9;
}

/** Milliseconds `timeZone` is ahead of UTC at `at` (falls back to the runtime zone). */
function zoneOffsetMs(timeZone: string | undefined, at: Date): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      ...(timeZone ? { timeZone } : {}),
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    }).formatToParts(at);
    const n = (type: string) => Number(parts.find((x) => x.type === type)?.value ?? 0);
    const wall = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
    return wall - Math.floor(at.getTime() / 1000) * 1000;
  } catch {
    return -at.getTimezoneOffset() * 60_000;
  }
}

/** Convert a wall-clock instant (held in UTC fields) in `timeZone` back to a real instant. */
function fromWall(wall: number, timeZone: string | undefined): Date {
  const guess = wall - zoneOffsetMs(timeZone, new Date(wall));
  return new Date(wall - zoneOffsetMs(timeZone, new Date(guess)));
}

/** An explicit clock time: "6pm", "6:30 pm", "18:30", "at 6". Null when none is given. */
export function parseClock(text: string): { hour: number; minute: number } | null {
  const t = text.toLowerCase();
  if (/\bnoon\b/.test(t)) return { hour: 12, minute: 0 };
  if (/\bmidnight\b/.test(t)) return { hour: 23, minute: 59 };
  const meridiem = t.match(/\b(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*([ap])\.?m\b/);
  if (meridiem) {
    const h = Number(meridiem[1]) % 12;
    return { hour: meridiem[3] === "p" ? h + 12 : h, minute: Number(meridiem[2] ?? 0) };
  }
  const h24 = t.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (h24) return { hour: Number(h24[1]), minute: Number(h24[2]) };
  const bare = t.match(/\bat\s+(1[0-2]|[1-9])\b(?!\s*(?:[:/-]|%|am|pm|people|places))/);
  if (bare) {
    const h = Number(bare[1]);
    // "at 6" with no am/pm: read 1–7 as afternoon/evening, 8–12 as given.
    const evening = h <= 7 || /\b(evening|tonight|afternoon)\b/.test(t);
    return { hour: evening && h < 12 ? h + 12 : h, minute: 0 };
  }
  return null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_NAMES =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAY_MONTH_SRC = `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_NAMES})\\b`;
const MONTH_DAY_SRC = `\\b(${MONTH_NAMES})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)`;

/**
 * Deterministic relative-date resolution. Returns an ISO string or null. `timeZone` is the zone the
 * person means ("tomorrow at 6pm" is 6pm where THEY are) — servers run in UTC, so callers there must
 * pass it; in the browser the runtime zone is already right.
 */
export function parseDue(text: string, now: Date, timeZone?: string): string | null {
  const t = text.toLowerCase();
  const clock = parseClock(t);
  const nowWall = now.getTime() + zoneOffsetMs(timeZone, now);
  const w = new Date(nowWall);
  const y = w.getUTCFullYear();
  const mo = w.getUTCMonth();
  const day = w.getUTCDate();
  const at = (yy: number, mm: number, dd: number, defaultHour = partOfDayHour(t)): string =>
    fromWall(
      Date.UTC(yy, mm, dd, clock?.hour ?? defaultHour, clock?.minute ?? 0),
      timeZone,
    ).toISOString();

  if (/\b(tomorrow|tmrw|tmr)\b/.test(t)) return at(y, mo, day + 1);
  if (/\btonight\b/.test(t)) return at(y, mo, day, 19);
  if (/\btoday\b|\bthis\s+(morning|afternoon|evening)\b/.test(t)) {
    // "today" with no time, said after 9am, means by the end of today — not a time already gone.
    const fallback = partOfDayHour(t);
    return at(y, mo, day, w.getUTCHours() >= fallback ? 21 : fallback);
  }
  if (/\bnext\s+week\b/.test(t)) return at(y, mo, day + 7);
  if (/\bnext\s+month\b/.test(t)) return at(y, mo + 1, day);
  const inDays = t.match(/\bin\s+(\d+)\s+days?\b/);
  if (inDays) return at(y, mo, day + parseInt(inDays[1]!, 10));

  const dm = t.match(new RegExp(DAY_MONTH_SRC));
  const md = dm ? null : t.match(new RegExp(MONTH_DAY_SRC));
  const dd = Number(dm?.[1] ?? md?.[2] ?? 0);
  const monthWord = dm?.[2] ?? md?.[1];
  if (monthWord && dd >= 1 && dd <= 31) {
    const mm = MONTHS.indexOf(monthWord.slice(0, 3));
    const passed = mm < mo || (mm === mo && dd < day);
    return at(passed ? y + 1 : y, mm, dd);
  }

  // weekday name → next occurrence (strictly future; same weekday → +7)
  const wd = t.match(WEEKDAY_RE);
  if (wd) {
    const target = WEEKDAY_ABBR[wd[1]!.slice(0, 3)]!;
    const delta = (target - w.getUTCDay() + 7) % 7 || 7;
    return at(y, mo, day + delta);
  }
  // A bare time ("call mom 6pm") → the next time the clock shows it.
  if (clock) {
    const passed = clock.hour * 60 + clock.minute <= w.getUTCHours() * 60 + w.getUTCMinutes();
    return at(y, mo, passed ? day + 1 : day);
  }
  return null;
}

/** Remove date/time phrases from a title — only once they really produced a due date. */
function stripWhen(title: string): string {
  return title
    .replace(new RegExp(`(?:\\b(?:on|by|due)\\s+)?${DAY_MONTH_SRC}`, "gi"), " ")
    .replace(new RegExp(`(?:\\b(?:on|by|due)\\s+)?${MONTH_DAY_SRC}`, "gi"), " ")
    .replace(
      /(?:\b(?:on|by|due|this|next)\s+)?\b(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?\b/gi,
      " ",
    )
    .replace(/(?:\b(?:at|by|due|@)\s*)?\b(?:1[0-2]|0?[1-9])(?:[:.][0-5]\d)?\s*[ap]\.?m\b\.?/gi, " ")
    .replace(/(?:\b(?:at|by|due)\s+)?\b(?:[01]?\d|2[0-3]):[0-5]\d\b/gi, " ")
    .replace(/\bat\s+(?:1[0-2]|[1-9])\b(?!\s*(?:[:/-]|%|people|places))/gi, " ")
    .replace(/\b(?:tmrw|tmr)\b/gi, " ")
    .replace(/(?:\b(?:at|by)\s+)?\b(?:noon|midnight)\b/gi, " ")
    .replace(/\b(?:by|due|on|at)\s*$/i, " ");
}

function cleanTitle(title: string): string {
  let out = title;
  for (const re of STRIP_RES) out = out.replace(re, " ");
  return out
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/[\s,;:-]+$/g, "")
    .trim();
}

export function parseTask(raw: string, now: Date, timeZone?: string): TaskDraft {
  const lines = raw.trim().split("\n");
  const firstLine = lines[0]?.trim() ?? "";
  const description = lines.slice(1).join("\n").trim();

  const urls = extractUrls(raw);
  const recurrence = parseRecurrence(raw);
  const priority = parsePriority(raw) ?? "medium";
  const estimatedMinutes = parseDuration(raw);
  const dueAt = parseDue(raw, now, timeZone);

  const title =
    cleanTitle(dueAt ? stripWhen(firstLine) : firstLine) ||
    cleanTitle(firstLine) ||
    "Untitled task";

  return { title, description, priority, estimatedMinutes, dueAt, recurrence, urls };
}
