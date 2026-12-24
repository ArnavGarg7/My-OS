import { parseClock, parseDue, parseTask } from "../task/parser";
import { parseDuration } from "../health/parser";
import { parseTransaction } from "../finance/parser";
import type { Intent } from "./types";

/**
 * Deterministic intent parser (Stage 9). Recognises the common commands WITHOUT calling
 * AI — cost discipline: everything computable stays deterministic; AI is only a fallback
 * for phrasings this misses. Reuses the existing `parseTask` for task creation (no second
 * parser). Returns null when it doesn't confidently match, so the server can try AI.
 */

const MIN_RE = /(\d{1,3})\s*(?:min|mins|minute|minutes|m)\b/;

function extractTaskQuery(text: string): string | null {
  const m = text.match(/\b(?:on|for)\s+(.+?)(?:\s+for\s+\d|\s*$)/i);
  const q = m?.[1]?.trim();
  return q && q.length > 0 ? q.replace(/[.?!]+$/, "").trim() : null;
}

const GLASS_ML = 250;
const HOUR_MS = 3_600_000;

/** "2 glasses", "500 ml", "1.5 litres" → millilitres. */
function parseVolumeMl(text: string): number | null {
  const m = text.match(
    /(\d+(?:\.\d+)?|an?|one|two|three)\s*(ml|millilit(?:er|re)s?|l|lit(?:er|re)s?|glass(?:es)?|bottles?|cups?)\b/,
  );
  if (!m) return null;
  const words: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3 };
  const n = words[m[1]!] ?? Number(m[1]);
  const unit = m[2]!;
  if (/^m/.test(unit)) return Math.round(n);
  if (/^l/.test(unit)) return Math.round(n * 1000);
  if (/^bottle/.test(unit)) return Math.round(n * 1000);
  return Math.round(n * GLASS_ML);
}

/** Things you SAY you did or want changed: logging, ticking off, moving. */
function parseAction(text: string, lower: string, now: Date, timeZone?: string): Intent | null {
  // Water: "drank 500ml water", "2 glasses of water"
  if (/\bwater\b/.test(lower) || /^(?:i )?(?:drank|drink)\b/.test(lower)) {
    const ml = parseVolumeMl(lower);
    if (ml && ml > 0 && ml <= 5000 && !/\b(plants?|bill)\b/.test(lower))
      return { kind: "log_water", amountMl: ml };
  }

  // Sleep: "slept 7 hours", "I slept for 6.5h". Past tense only, so "sleep 8 hours daily" stays a task.
  if (/^(?:i )?slept\b/.test(lower)) {
    const minutes = parseDuration(lower);
    if (minutes >= 10 && minutes <= 24 * 60) return { kind: "log_sleep", durationMinutes: minutes };
  }

  // Money: "spent 250 on lunch", "paid ₹1,200 for electricity"
  if (/^(?:i )?(?:spent|paid|bought)\b/.test(lower) && /\d/.test(lower)) {
    const t = parseTransaction(text);
    if (t.amount > 0)
      return { kind: "log_expense", amount: t.amount, category: t.category, note: t.merchant };
  }

  // New habit: "new habit read 10 pages", "add habit: gym"
  const habit = text.match(
    /^(?:add|new|create|start)?\s*(?:a\s+)?(?:new\s+)?habit\s*(?:to|of)?\s*:?\s+(.+)$/i,
  );
  if (habit?.[1]) return { kind: "create_habit", name: habit[1].trim() };

  // Done: "finished DBMS assignment", "mark gym as done"
  const done =
    text.match(/^mark\s+(.+?)\s+(?:as\s+)?(?:done|complete|completed|finished)$/i) ??
    text.match(/^(?:i(?:'ve)?\s+)?(?:finished|completed|done with|complete|tick off)\s+(.+)$/i);
  if (done?.[1]) return { kind: "complete_task", query: stripArticle(done[1]) };

  // Move: "move OS lecture to tomorrow 5pm"
  const move = text.match(
    /^(?:move|reschedule|push|postpone|shift|delay)\s+(.+?)\s+(?:to|till|until|by)\s+(.+)$/i,
  );
  if (move?.[1] && move[2]) {
    const to = parseDue(move[2], now, timeZone);
    if (to) return { kind: "reschedule", query: stripArticle(move[1]), to };
  }

  // Event: only with an actual clock time — "schedule OS lecture tomorrow 11am"
  const event = text.match(
    /^(?:(?:schedule|book)|(?:add|create|new)\s+(?:an?\s+)?(?:calendar\s+)?(?:event|meeting|class|appointment))\s*:?\s+(.+)$/i,
  );
  const eventText = event?.[1] ?? (isBareEvent(text) ? text : null);
  if (eventText && parseClock(eventText)) {
    const draft = parseTask(eventText, now, timeZone);
    if (draft.dueAt) {
      const minutes = draft.estimatedMinutes ?? 60;
      return {
        kind: "create_event",
        title: draft.title,
        startAt: draft.dueAt,
        endAt: new Date(Date.parse(draft.dueAt) + (minutes / 60) * HOUR_MS).toISOString(),
      };
    }
  }
  return null;
}

const NOT_AN_EVENT_RE =
  /^(?:what|when|where|which|who|how|why|is|are|do|does|did|can|could|any|show|list|cancel|delete|remove|move|reschedule|shift|prepare|prep|study|revise|submit|finish|complete|write|send|call|remind|task|todo|note)\b/i;

/** "Meeting with Rahul friday 4pm", "DBMS class tomorrow 9am" — named like an event, not asked or told. */
function isBareEvent(text: string): boolean {
  return (
    !text.endsWith("?") &&
    !NOT_AN_EVENT_RE.test(text) &&
    /^(?:[\w.-]+\s+){0,2}(?:meeting|class|lecture|appointment|interview|exam|viva)\s+(?:with|at|on|today|tonight|tomorrow|next|this|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|\d)/i.test(
      text,
    )
  );
}

function stripArticle(text: string): string {
  return text
    .trim()
    .replace(/^(?:my|the|a|an)\s+/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
}

/**
 * `timeZone` is the person's zone, so "tomorrow 6pm" means their 6pm. Servers must pass it.
 */
export function parseIntent(raw: string, now: Date, timeZone?: string): Intent | null {
  const text = raw.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  const action = parseAction(text, lower, now, timeZone);
  if (action) return action;

  // Weather
  if (/\bweather\b/.test(lower)) {
    return { kind: "weather", when: /\btomorrow\b/.test(lower) ? "tomorrow" : "today" };
  }

  // Recommendation ("what should I work on / do next")
  if (/\b(what should i (work on|do)|what.?s next|next action|what to work on)\b/.test(lower)) {
    return { kind: "recommend" };
  }

  // Workload ("is my day overloaded")
  if (
    /\b(overloaded|over-?loaded|workload|too much (today|on)|is my day (full|packed))\b/.test(lower)
  ) {
    return { kind: "workload" };
  }

  // Calendar / meetings / schedule
  if (/\b(meeting|meetings|schedule|agenda|calendar)\b/.test(lower)) {
    return { kind: "query_calendar", range: /\btomorrow\b/.test(lower) ? "tomorrow" : "today" };
  }

  // Start focus / deep work / pomodoro (optionally with duration + task)
  if (/\b(focus|deep work|pomodoro)\b/.test(lower) && /\b(start|begin|do|run)\b/.test(lower)) {
    const mins = lower.match(MIN_RE);
    return {
      kind: "start_focus",
      taskQuery: extractTaskQuery(text),
      durationMinutes: mins?.[1] ? Number(mins[1]) : null,
    };
  }

  // Capture to inbox
  const capture = text.match(/^(?:capture|note|remember|jot)\s+(?:this\s+)?(?:as\s+)?(.+)$/i);
  if (capture?.[1]) return { kind: "capture_inbox", content: capture[1].trim() };

  // Create task (explicit verb prefix — a bare phrase is too ambiguous to auto-create)
  const create = text.match(
    /^(?:(?:please\s+)?remind me (?:to|about)|(?:add|create|new)\s+(?:a\s+)?(?:new\s+)?(?:task|todo|to-do)(?:\s+to)?|add|create|new task|task|todo)\s*:?\s+(.+)$/i,
  );
  if (create?.[1]) {
    const draft = parseTask(create[1].trim(), now, timeZone);
    return {
      kind: "create_task",
      title: draft.title,
      dueAt: draft.dueAt ?? null,
      priority: draft.priority,
      estimatedMinutes: draft.estimatedMinutes ?? null,
    };
  }

  return null;
}
