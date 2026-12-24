import "server-only";
import type { Database } from "@myos/db";
import {
  parseIntent,
  type Intent,
  type IntentPreview,
  type IntentSource,
} from "@myos/core/interaction";
import { parseTask } from "@myos/core/task";
import * as taskService from "../task/service";
import * as inboxService from "../inbox/service";
import * as focusService from "../focus/service";
import * as calendarService from "../calendar/service";
import * as chiefService from "../chief/service";
import * as adaptationService from "../adaptation/service";
import { currentWeather } from "../connectors/weather";
import * as financeService from "../finance/service";
import * as healthService from "../health/service";
import * as lifeService from "../life/service";
import * as timelineService from "../timeline/service";
import { todayInTimeZone, dayRangeInZone } from "@myos/core/today";
import { isOpenStatus } from "@myos/core/task";
import { classifyIntent } from "./ai-intent";

/**
 * Interaction service (Stage 9). Turns natural language into a validated, previewable intent
 * and — on explicit confirm — executes it through the EXISTING capabilities. Deterministic
 * parser first (no AI cost); AI fallback only when it misses. AI is never the source of
 * truth: every target is resolved against real server data here, ambiguity asks for
 * clarification (never guesses), and reads return grounded answers. The OS works even if AI
 * is unavailable. `name`/`prefs` come from the identity on the context.
 */

export interface DayPrefs {
  preferredStartOfDay: string;
  preferredEndOfDay: string;
}

export interface InterpretInput {
  text: string;
  name: string;
  prefs: DayPrefs;
  /** Optional saved location for weather (client-provided; honest "unavailable" without it). */
  location?: string | null;
}

/** "Tue 23 Dec, 6:00 pm" in the person's own zone. */
export function whenLabel(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !["the", "my", "to", "for", "of", "and"].includes(w));

/**
 * Find what the person means by a few words: every word must appear in the title. An exact title wins;
 * otherwise all matches come back and the caller asks rather than guesses.
 */
export function matchByTitle<T>(items: T[], query: string, title: (t: T) => string): T[] {
  const q = words(query);
  if (q.length === 0) return [];
  const exact = items.filter((i) => title(i).toLowerCase() === query.toLowerCase());
  if (exact.length > 0) return exact.slice(0, 1);
  return items.filter((i) => {
    const t = title(i).toLowerCase();
    return q.every((w) => t.includes(w));
  });
}

async function openTasks(db: Database, query: string) {
  const all = (await taskService.list(db, {})).filter((t) => isOpenStatus(t.status));
  return matchByTitle(all, query, (t) => t.title);
}

async function upcomingEvents(db: Database, query: string) {
  const now = Date.now();
  const all = await calendarService.list(db, {
    from: new Date(now - 12 * 3_600_000).toISOString(),
    to: new Date(now + 30 * 86_400_000).toISOString(),
  });
  return matchByTitle(all, query, (e) => e.title);
}

const failed = (kind: Intent["kind"], message: string): ExecuteResult => ({
  ok: false,
  kind,
  message,
  navigateHref: null,
});

const which = (query: string, titles: string[]) =>
  `“${query}” could be ${titles
    .slice(0, 3)
    .map((t) => `“${t}”`)
    .join(" or ")}. Say a bit more of the name.`;

function base(intent: Intent, source: IntentSource, over: Partial<IntentPreview>): IntentPreview {
  return {
    intent,
    source,
    title: over.title ?? "Interpretation",
    summary: over.summary ?? "",
    executable: over.executable ?? false,
    confirm: over.confirm ?? false,
    ...(over.clarification ? { clarification: over.clarification } : {}),
    ...(over.answer !== undefined ? { answer: over.answer } : {}),
    ...(over.navigateHref !== undefined ? { navigateHref: over.navigateHref } : {}),
  };
}

async function preview(
  db: Database,
  tz: string,
  intent: Intent,
  source: IntentSource,
  input: InterpretInput,
): Promise<IntentPreview> {
  const now = new Date();
  switch (intent.kind) {
    case "create_task": {
      const due = intent.dueAt ? ` · due ${whenLabel(intent.dueAt, tz)}` : "";
      const est = intent.estimatedMinutes ? ` · ${intent.estimatedMinutes}m` : "";
      return base(intent, source, {
        title: "Create task",
        summary: `${intent.title}${due}${est}`,
        executable: true,
      });
    }
    case "capture_inbox":
      return base(intent, source, {
        title: "Capture to Inbox",
        summary: intent.content,
        executable: true,
      });
    case "complete_task":
      return base(intent, source, {
        title: "Mark as done",
        summary: intent.query,
        executable: true,
      });
    case "complete_habit":
      return base(intent, source, { title: "Tick habit", summary: intent.query, executable: true });
    case "reschedule":
      return base(intent, source, {
        title: "Move",
        summary: `${intent.query} → ${whenLabel(intent.to, tz)}`,
        executable: true,
      });
    case "create_event":
      return base(intent, source, {
        title: "Add to calendar",
        summary: `${intent.title} · ${whenLabel(intent.startAt, tz)}`,
        executable: true,
      });
    case "create_habit":
      return base(intent, source, { title: "New habit", summary: intent.name, executable: true });
    case "log_water":
      return base(intent, source, {
        title: "Log water",
        summary: `${intent.amountMl} ml`,
        executable: true,
      });
    case "log_sleep":
      return base(intent, source, {
        title: "Log sleep",
        summary: hoursAndMinutes(intent.durationMinutes),
        executable: true,
      });
    case "log_expense":
      return base(intent, source, {
        title: "Log expense",
        summary: `${intent.amount} · ${intent.note || intent.category}`,
        executable: true,
      });
    case "start_focus": {
      const duration = intent.durationMinutes ?? 25;
      if (intent.taskQuery) {
        const matches = await taskService.search(db, intent.taskQuery).catch(() => []);
        const open = matches.filter((t) => t.status !== "completed");
        if (open.length > 1) {
          return base(intent, source, {
            title: "Start focus",
            summary: `Which task? (${duration}m)`,
            executable: false,
            clarification: {
              question: `Multiple tasks match "${intent.taskQuery}". Which one?`,
              options: open.slice(0, 6).map((t) => ({ id: t.id, label: t.title })),
            },
          });
        }
        const task = open[0];
        return base(intent, source, {
          title: "Start focus",
          summary: task
            ? `${duration}m on "${task.title}"`
            : `${duration}m (no matching task — general session)`,
          executable: true,
        });
      }
      return base(intent, source, {
        title: "Start focus",
        summary: `${duration}m deep work session`,
        executable: true,
      });
    }
    case "query_calendar": {
      const day = intent.range === "tomorrow" ? new Date(now.getTime() + 86_400_000) : now;
      const range = dayRangeInZone(tz, todayInTimeZone(tz, day));
      const events = await calendarService.list(db, range).catch(() => []);
      const answer =
        events.length === 0
          ? `No events ${intent.range}.`
          : `${events.length} event${events.length === 1 ? "" : "s"} ${intent.range}: ` +
            events
              .slice(0, 4)
              .map(
                (e) =>
                  `${e.title} (${new Date(e.startAt).toLocaleTimeString("en-IN", { timeZone: tz, hour: "numeric", minute: "2-digit" })})`,
              )
              .join(", ");
      return base(intent, source, {
        title: "Calendar",
        summary: answer,
        answer,
        navigateHref: "/calendar",
      });
    }
    case "recommend": {
      const nowData = await chiefService.now(db, tz, input.name).catch(() => null);
      const rec = nowData?.recommendation as
        { title?: string; rationale?: string; summary?: string } | null | undefined;
      const recText = rec?.title ?? rec?.summary;
      const answer = recText
        ? `${recText}${rec?.rationale ? ` — ${rec.rationale}` : ""}`
        : "Nothing pressing right now.";
      return base(intent, source, {
        title: "My OS recommends",
        summary: answer,
        answer,
        navigateHref: "/today",
      });
    }
    case "workload": {
      const plan = await adaptationService.todayPlan(db, tz, input.prefs).catch(() => null);
      const answer = plan
        ? plan.overloaded
          ? `${plan.headline} — expected ${plan.expectedMinutes}m vs ${plan.realisticCapacityMinutes}m capacity.`
          : "Your day looks realistic."
        : "Not enough data to assess your day yet.";
      return base(intent, source, {
        title: "Workload",
        summary: answer,
        answer,
        navigateHref: "/planner",
      });
    }
    case "weather": {
      const reading = await currentWeather(input.location ?? null);
      const answer =
        reading.status === "ok"
          ? `${reading.location}: ${reading.tempC}°C, ${reading.description} (feels ${reading.feelsLikeC}°C).`
          : (reading.message ?? "Weather unavailable.");
      return base(intent, source, { title: "Weather", summary: answer, answer });
    }
    default:
      return base(intent, source, {
        title: "Not understood",
        summary: "Try “add …”, “start focus …”, “what should I work on?”, or “weather”.",
        executable: false,
      });
  }
}

export async function interpret(
  db: Database,
  tz: string,
  input: InterpretInput,
): Promise<IntentPreview> {
  const text = input.text.trim();
  if (!text)
    return base({ kind: "unknown", text: "" }, "none", {
      title: "Not understood",
      summary: "Say or type a command.",
    });

  let intent = parseIntent(text, new Date(), tz);
  let source: IntentSource = "deterministic";
  if (!intent) {
    const ai = await classifyIntent(text).catch(() => null);
    if (ai) {
      intent = ai;
      source = "ai";
      // The AI classifies the KIND but its strict schema drops structured details
      // (it always returns dueAt:null). For task creation, re-run the deterministic
      // task parser on the ORIGINAL text so "buy groceries tomorrow" keeps its due
      // date / priority / estimate — parseTask stays the source of truth for task NL,
      // while we keep the AI's cleaner title.
      if (intent.kind === "create_task") {
        const draft = parseTask(text, new Date(), tz);
        intent = {
          kind: "create_task",
          title: intent.title || draft.title,
          dueAt: intent.dueAt ?? draft.dueAt ?? null,
          priority: draft.priority !== "medium" ? draft.priority : intent.priority,
          estimatedMinutes: intent.estimatedMinutes ?? draft.estimatedMinutes ?? null,
        };
      }
    } else {
      intent = { kind: "unknown", text };
      source = "none";
    }
  }
  return preview(db, tz, intent, source, input);
}

export interface ExecuteResult {
  ok: boolean;
  kind: Intent["kind"];
  message: string;
  navigateHref: string | null;
}

/**
 * Record what was done, so Timeline and Analytics count it like the same action done on its own page.
 * The action itself already succeeded, so a failure here must not report it as failed.
 */
async function logActivity(db: Database, event: Parameters<typeof timelineService.record>[1]) {
  await timelineService
    .record(db, event)
    .catch((err: unknown) => console.warn("activity not recorded", err));
}

/**
 * Execute a previously-previewed intent through the existing capability. Server-authoritative:
 * targets are re-resolved here; read intents just navigate. `taskId` (from a clarification
 * choice) overrides the query when provided.
 */
export async function execute(
  db: Database,
  tz: string,
  intent: Intent,
  opts?: { taskId?: string | null; location?: string | null; name?: string },
): Promise<ExecuteResult> {
  switch (intent.kind) {
    case "create_task": {
      const task = await taskService.create(db, {
        title: intent.title,
        priority: intent.priority as never,
        ...(intent.dueAt ? { dueAt: intent.dueAt } : {}),
        ...(intent.estimatedMinutes ? { estimatedMinutes: intent.estimatedMinutes } : {}),
      });
      await logActivity(db, {
        eventType: "task.created",
        source: "task",
        title: task.title,
        entityId: task.id,
      });
      return {
        ok: true,
        kind: intent.kind,
        message: `Added “${task.title}”${task.dueAt ? ` · ${whenLabel(task.dueAt, tz)}` : ""}`,
        navigateHref: "/tasks",
      };
    }
    case "complete_task": {
      const matches = await openTasks(db, intent.query);
      if (matches.length > 1)
        return failed(
          intent.kind,
          which(
            intent.query,
            matches.map((t) => t.title),
          ),
        );
      if (matches[0]) {
        await taskService.complete(db, matches[0].id);
        await logActivity(db, {
          eventType: "task.completed",
          source: "task",
          title: matches[0].title,
          entityId: matches[0].id,
        });
        return {
          ok: true,
          kind: intent.kind,
          message: `Done: “${matches[0].title}”`,
          navigateHref: null,
        };
      }
      // "finished gym" may be a habit rather than a task.
      return execute(db, tz, { kind: "complete_habit", query: intent.query }, opts);
    }
    case "complete_habit": {
      const habits = (await lifeService.listHabits(db)).filter((h) => !h.archived);
      const matches = matchByTitle(habits, intent.query, (h) => h.name);
      if (matches.length !== 1)
        return failed(
          intent.kind,
          matches.length > 1
            ? which(
                intent.query,
                matches.map((h) => h.name),
              )
            : `I couldn't find an open task or habit called “${intent.query}”.`,
        );
      await lifeService.completeHabit(db, matches[0]!.id, todayInTimeZone(tz));
      await logActivity(db, {
        eventType: "life_habit.completed",
        source: "life",
        title: matches[0]!.name,
        entityId: matches[0]!.id,
      });
      return {
        ok: true,
        kind: intent.kind,
        message: `Ticked “${matches[0]!.name}” for today`,
        navigateHref: null,
      };
    }
    case "reschedule": {
      const [tasks, events] = await Promise.all([
        openTasks(db, intent.query),
        upcomingEvents(db, intent.query),
      ]);
      const total = tasks.length + events.length;
      if (total !== 1)
        return failed(
          intent.kind,
          total > 1
            ? which(intent.query, [...tasks.map((t) => t.title), ...events.map((e) => e.title)])
            : `I couldn't find “${intent.query}” in your tasks or calendar.`,
        );
      const task = tasks[0];
      const event = events[0];
      if (task) await taskService.update(db, { id: task.id, dueAt: intent.to });
      else if (event) {
        const length = Date.parse(event.endAt) - Date.parse(event.startAt);
        await calendarService.update(db, {
          id: event.id,
          startAt: intent.to,
          endAt: new Date(Date.parse(intent.to) + length).toISOString(),
        });
      }
      return {
        ok: true,
        kind: intent.kind,
        message: `Moved “${(task ?? event)!.title}” to ${whenLabel(intent.to, tz)}`,
        navigateHref: null,
      };
    }
    case "create_event": {
      const event = await calendarService.create(db, {
        title: intent.title,
        startAt: intent.startAt,
        endAt: intent.endAt,
        timezone: tz,
        allDay: false,
        status: "confirmed",
      });
      return {
        ok: true,
        kind: intent.kind,
        message: `Added “${event.title}” · ${whenLabel(event.startAt, tz)}`,
        navigateHref: "/calendar",
      };
    }
    case "create_habit": {
      const habit = await lifeService.createHabit(db, { name: intent.name, frequency: "daily" });
      return {
        ok: true,
        kind: intent.kind,
        message: `New daily habit: “${habit.name}”`,
        navigateHref: "/habits",
      };
    }
    case "log_water": {
      await healthService.logWater(db, tz, { amountMl: intent.amountMl, source: "water" });
      await logActivity(db, { eventType: "health.logged", source: "health", title: "Water" });
      return {
        ok: true,
        kind: intent.kind,
        message: `Logged ${intent.amountMl} ml of water`,
        navigateHref: null,
      };
    }
    case "log_sleep": {
      const wake = new Date();
      const bed = new Date(wake.getTime() - intent.durationMinutes * 60_000);
      await healthService.logSleep(db, tz, {
        bedTime: bed.toISOString(),
        wakeTime: wake.toISOString(),
        quality: 70, // Same middle value the Health page uses when nobody rates it.
      });
      await logActivity(db, { eventType: "health.logged", source: "health", title: "Sleep" });
      return {
        ok: true,
        kind: intent.kind,
        message: `Logged ${hoursAndMinutes(intent.durationMinutes)} of sleep`,
        navigateHref: null,
      };
    }
    case "log_expense": {
      const accounts = await financeService.accounts(db);
      const account =
        accounts[0] ??
        (await financeService.createAccount(db, {
          name: "Cash",
          type: "cash",
          openingBalance: 0,
          institution: "",
        }));
      await financeService.record(db, "expense", {
        accountId: account.id,
        amount: intent.amount,
        category: intent.category,
        merchant: intent.note,
      });
      await logActivity(db, {
        eventType: "finance.transaction",
        source: "finance",
        title: intent.note || intent.category,
      });
      return {
        ok: true,
        kind: intent.kind,
        message: `Logged ${intent.amount}${intent.note ? ` for ${intent.note}` : ""} (${account.name})`,
        navigateHref: "/finance",
      };
    }
    case "capture_inbox": {
      await inboxService.capture(db, {
        type: "text",
        content: intent.content,
        source: "quick_add",
      });
      return { ok: true, kind: intent.kind, message: "Captured to Inbox", navigateHref: "/inbox" };
    }
    case "start_focus": {
      let taskId = opts?.taskId ?? null;
      if (!taskId && intent.taskQuery) {
        const matches = (await taskService.search(db, intent.taskQuery).catch(() => [])).filter(
          (t) => t.status !== "completed",
        );
        if (matches.length === 1) taskId = matches[0]!.id;
      }
      await focusService.start(db, tz, {
        type: "focus",
        plannedMinutes: intent.durationMinutes ?? 25,
        ...(taskId ? { taskId } : {}),
      });
      return {
        ok: true,
        kind: intent.kind,
        message: "Focus session started",
        navigateHref: "/focus",
      };
    }
    default:
      return {
        ok: false,
        kind: intent.kind,
        message: "Nothing to run.",
        navigateHref:
          intent.kind === "query_calendar"
            ? "/calendar"
            : intent.kind === "workload"
              ? "/planner"
              : intent.kind === "recommend"
                ? "/today"
                : null,
      };
  }
}

/** 450 → "7h 30m". */
function hoursAndMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h}h` : "", m ? `${m}m` : ""].filter(Boolean).join(" ");
}

/** Intents that only answer a question. Everything else changes something. */
const READS = new Set<Intent["kind"]>(["query_calendar", "recommend", "workload", "weather"]);

/** The add box: do it, answer it, or make it a task. No model call — it has to feel instant. */
export async function quickAdd(
  db: Database,
  tz: string,
  input: InterpretInput,
): Promise<ExecuteResult & { answer: string | null }> {
  const now = new Date();
  const parsed = parseIntent(input.text, now, tz);
  if (parsed && READS.has(parsed.kind)) {
    const p = await preview(db, tz, parsed, "deterministic", input);
    return {
      ok: true,
      kind: parsed.kind,
      message: p.summary,
      answer: p.answer ?? p.summary,
      navigateHref: p.navigateHref ?? null,
    };
  }
  if (parsed) {
    const result = await execute(db, tz, parsed, { name: input.name });
    return { ...result, answer: null };
  }
  const draft = parseTask(input.text, now, tz);
  const result = await execute(db, tz, {
    kind: "create_task",
    title: draft.title,
    dueAt: draft.dueAt ?? null,
    priority: draft.priority,
    estimatedMinutes: draft.estimatedMinutes ?? null,
  });
  return { ...result, answer: null };
}
