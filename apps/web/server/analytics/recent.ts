import "server-only";
import { dateKeyInZone } from "@myos/core/calendar";
import type { Database } from "@myos/db";
import { list as listTasks } from "../task/service";
import { history as focusHistory } from "../focus/service";
import { list as listJournal } from "../journal/service";
import { list as listEvents } from "../calendar/service";
import { listCompletions } from "../life/repository";

/**
 * What actually happened in the last two weeks, day by day, counted from the modules that own it. No
 * scores: this is what Analytics can show from the very first task, before there is enough to judge.
 */
export const RECENT_KEYS = ["tasks", "habits", "focusMinutes", "events", "journal"] as const;
export type RecentKey = (typeof RECENT_KEYS)[number];
export type RecentDay = { date: string } & Record<RecentKey, number>;

const DAYS = 14;

export async function recent(
  db: Database,
  tz: string,
  now = new Date(),
): Promise<{ days: RecentDay[] }> {
  const start = new Date(now.getTime() - DAYS * 86_400_000);
  const [tasks, sessions, entries, events, completions] = await Promise.all([
    listTasks(db, {}).catch(() => []),
    focusHistory(db, 200).catch(() => []),
    listJournal(db).catch(() => []),
    listEvents(db, { from: start.toISOString(), to: now.toISOString() }).catch(() => []),
    listCompletions(db).catch(() => []),
  ]);

  const days: RecentDay[] = Array.from({ length: DAYS }, (_, i) => ({
    date: dateKeyInZone(new Date(now.getTime() - (DAYS - 1 - i) * 86_400_000).toISOString(), tz),
    tasks: 0,
    habits: 0,
    focusMinutes: 0,
    events: 0,
    journal: 0,
  }));
  const byDate = new Map(days.map((d) => [d.date, d]));
  const add = (date: string, key: RecentKey, n = 1) => {
    const day = byDate.get(date);
    if (day) day[key] += n;
  };
  const at = (iso: string) => dateKeyInZone(iso, tz);

  for (const t of tasks) if (t.completedAt) add(at(t.completedAt), "tasks");
  for (const c of completions) add(c.date, "habits");
  for (const s of sessions) {
    if (!s.startedAt || !s.endedAt) continue;
    const ms = Date.parse(s.endedAt) - Date.parse(s.startedAt) - s.pausedDurationMs;
    add(at(s.endedAt), "focusMinutes", Math.max(0, Math.round(ms / 60_000)));
  }
  for (const e of events) {
    if (e.status !== "cancelled" && Date.parse(e.endAt) <= now.getTime()) {
      add(at(e.startAt), "events");
    }
  }
  for (const j of entries) add(at(j.createdAt), "journal");
  return { days };
}
