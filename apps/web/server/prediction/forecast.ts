import "server-only";
import { goalProgress } from "@myos/core/goal";
import { isOpenStatus } from "@myos/core/task";
import { dayRangeInZone, todayInTimeZone } from "@myos/core/today";
import type { Database } from "@myos/db";
import type { PredictionInput } from "@myos/core/prediction";
import * as taskService from "../task/service";
import * as goalService from "../goal/service";
import * as calendarService from "../calendar/service";
import * as healthService from "../health/service";

/**
 * Feature extraction (Sprint 6.2). READ-ONLY over module read models → the numeric inputs the
 * prediction models consume. Never mutates; reads degrade to empties so a run always completes.
 *
 * Only MEASURED history goes in. A model whose history doesn't exist yet is left out, so the app says
 * nothing rather than dressing a constant up as "historical data points".
 */
const DAY = 86_400_000;
/** Finished tasks looked back over to measure pace. */
const VELOCITY_WINDOW_DAYS = 14;
const MIN_COMPLETIONS = 3;
const MIN_HEALTH_DAYS = 4;

export async function gatherPredictionInput(
  db: Database,
  tz: string,
  now = new Date(),
): Promise<PredictionInput> {
  const { from: weekStart } = dayRangeInZone(tz, todayInTimeZone(tz, now));
  const weekEnd = new Date(Date.parse(weekStart) + 7 * DAY).toISOString();

  const [tasks, goals, events, readinessHistory] = await Promise.all([
    taskService.list(db, {}).catch(() => []),
    goalService.list(db).catch(() => []),
    calendarService.list(db, { from: weekStart, to: weekEnd }).catch(() => []),
    healthService.measuredReadiness(db, 14).catch(() => []),
  ]);

  const due = (t: { dueAt: string | null }) => new Date(t.dueAt!).getTime();
  const dated = tasks
    .filter((t) => isOpenStatus(t.status) && t.dueAt)
    .sort((a, b) => due(a) - due(b));

  // Overdue items are facts: always reported, whatever the history.
  const deadlines: NonNullable<PredictionInput["deadlines"]> = dated
    .filter((t) => due(t) < now.getTime())
    .slice(0, 3)
    .map((t) => ({
      id: t.id,
      label: t.title,
      remainingTasks: 1,
      completionVelocity: 0,
      availableDays: 0,
      overdueDays: Math.max(1, Math.ceil((now.getTime() - due(t)) / DAY)),
    }));

  // The next due cluster, judged against the pace actually kept over the last two weeks.
  const completions = tasks.filter(
    (t) =>
      t.completedAt &&
      now.getTime() - new Date(t.completedAt).getTime() < VELOCITY_WINDOW_DAYS * DAY,
  ).length;
  const soonest = dated.find((t) => due(t) >= now.getTime());
  if (soonest && completions >= MIN_COMPLETIONS) {
    deadlines.push({
      id: soonest.id,
      label: soonest.title,
      remainingTasks: dated.filter((t) => due(t) <= due(soonest)).length,
      completionVelocity: Math.round((completions / VELOCITY_WINDOW_DAYS) * 10) / 10,
      availableDays: Math.max(1, Math.ceil((due(soonest) - now.getTime()) / DAY)),
      completions,
    });
  }

  // Goals with a real target date and at least a week of life: pace = progress so far / days so far.
  const goalInputs: NonNullable<PredictionInput["goals"]> = goals
    .filter((g) => g.status === "active" && g.targetDate)
    .flatMap((g) => {
      const age = Math.floor((now.getTime() - new Date(g.createdAt).getTime()) / DAY);
      const left = Math.ceil((new Date(g.targetDate!).getTime() - now.getTime()) / DAY);
      if (age < 7 || left <= 0) return [];
      const progress = goalProgress(g).overall;
      const pace = Math.round((progress / age) * 10) / 10;
      return [
        {
          id: g.id,
          label: g.title,
          progress,
          progressHistory: [pace],
          daysRemaining: left,
        },
      ];
    })
    .slice(0, 5);

  // Schedule: booked minutes per day across the week, straight from the calendar.
  const byDay = new Map<string, number>();
  for (const e of events) {
    const d = todayInTimeZone(tz, new Date(e.startAt));
    const mins = Math.max(0, (Date.parse(e.endAt) - Date.parse(e.startAt)) / 60_000);
    byDay.set(d, (byDay.get(d) ?? 0) + mins);
  }
  const bookedMinutesByDay = Array.from(
    { length: 7 },
    (_, i) => byDay.get(todayInTimeZone(tz, new Date(now.getTime() + i * DAY))) ?? 0,
  );

  return {
    deadlines,
    goals: goalInputs,
    ...(events.length > 0 ? { schedule: { bookedMinutesByDay, dayCapacityMinutes: 480 } } : {}),
    ...(readinessHistory.length >= MIN_HEALTH_DAYS
      ? { health: { readinessHistory, sleepHistory: [], workoutDays: [] } }
      : {}),
  };
}
