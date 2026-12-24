import "server-only";
import { randomUUID } from "node:crypto";
import { dailyTime, makeTrigger, type TriggerKind } from "@myos/core/automation";
import { timeInZone } from "@myos/core/calendar";
import type { Database } from "@myos/db";
import * as calendarService from "../calendar/service";
import * as repo from "./repository";
import { fire, seedBuiltins, type AutomationPrefs } from "./service";

/**
 * What sets rules off. The worker calls `tick` every minute for the ones about time (daily rules, calendar
 * events starting and ending); `emit` is for things the person does (finishing a task or a focus session).
 */
const MINUTE = 60_000;
/** After an outage, catch up on this much and drop the rest: a 9:00 reminder is no use at noon. */
const MAX_CATCH_UP = 10;

/** The last minute handled, for each account's database. */
const lastMinutes = new WeakMap<Database, number>();

export async function tick(
  db: Database,
  prefs: AutomationPrefs,
  now = new Date(),
  since: number | null = lastMinutes.get(db) ?? null,
): Promise<{ fired: number }> {
  const minute = Math.floor(now.getTime() / MINUTE);
  const from = Math.max((since ?? minute - 1) + 1, minute - MAX_CATCH_UP + 1);
  lastMinutes.set(db, Math.max(minute, lastMinutes.get(db) ?? 0));
  if (from > minute) return { fired: 0 };

  await seedBuiltins(db);
  const rules = (await repo.list(db)).filter((r) => r.status === "enabled");
  const due: { kind: TriggerKind; event: string; payload: Record<string, unknown> }[] = [];

  const times = new Set<string>();
  for (let m = from; m <= minute; m++) {
    times.add(timeInZone(new Date(m * MINUTE).toISOString(), prefs.timezone));
  }
  const daily = rules.filter((r) => r.trigger.kind === "time").map((r) => r.trigger.event);
  for (const event of new Set(daily)) {
    const time = dailyTime(event);
    if (time && times.has(time)) due.push({ kind: "time", event, payload: {} });
  }

  if (rules.some((r) => r.trigger.kind === "calendar")) {
    const inWindow = (iso: string) => {
      const m = Math.floor(Date.parse(iso) / MINUTE);
      return m >= from && m <= minute;
    };
    const events = await calendarService.list(db, {
      from: new Date(from * MINUTE).toISOString(),
      to: new Date((minute + 1) * MINUTE).toISOString(),
    });
    for (const e of events) {
      if (e.allDay || e.status === "cancelled") continue;
      const payload = { eventTitle: e.title };
      if (inWindow(e.endAt)) {
        due.push({ kind: "calendar", event: "calendar.meeting_ended", payload });
      }
      if (inWindow(e.startAt)) {
        due.push({ kind: "calendar", event: "calendar.meeting_started", payload });
      }
    }
  }

  let fired = 0;
  for (const d of due) {
    const trigger = makeTrigger(randomUUID(), d.kind, d.event, now, d.payload, { origin: "clock" });
    fired += (await fire(db, trigger, prefs, now)).length;
  }
  return { fired };
}

/** Something the person just did. Never waits and never fails the action that caused it. */
export function emit(
  db: Database,
  prefs: AutomationPrefs,
  kind: TriggerKind,
  event: string,
  payload: Record<string, unknown> = {},
): void {
  const now = new Date();
  void fire(db, makeTrigger(randomUUID(), kind, event, now, payload, { origin: "app" }), prefs, now)
    .then(() => undefined)
    .catch(() => undefined);
}
