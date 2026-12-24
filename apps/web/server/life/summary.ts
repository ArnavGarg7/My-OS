import "server-only";
import {
  averageConsistency,
  buildSummary,
  completionsFor,
  computeReadiness,
  computeStreaks,
  defaultInputs,
  dueMedications,
  injuryBurden,
  trainingLoad,
  isApplicableDay,
  isDue,
  type LifeSummary,
  type Readiness,
  type ReadinessInputs,
  type StreakInfo,
} from "@myos/core/life";
import { todayInTimeZone, wallClockNow } from "@myos/core/today";
import type { Database } from "@myos/db";
import * as repo from "./repository";

/** The server's own zone (`TZ`, set to the owner's in deployment) for callers without a request. */
const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Life summary + readiness (Sprint 4.2). Loads life collections and defers to the pure
 * core derivations. Readiness uses life-derived inputs (habit consistency, injury burden,
 * workout load) over neutral health baselines — the life domain owns NO health logic;
 * the Health engine (2.9) remains the source of sleep/recovery/hydration/nutrition.
 */
export async function readinessInputs(
  db: Database,
  now = wallClockNow(localZone()),
): Promise<ReadinessInputs> {
  const [habits, completions, injuries, workouts, medications, medicationLogs] = await Promise.all([
    repo.listHabits(db),
    repo.listCompletions(db),
    repo.listInjuries(db),
    repo.listWorkouts(db),
    repo.listMedications(db),
    repo.listMedicationLogs(db),
  ]);
  return {
    ...defaultInputs(),
    habitConsistency: averageConsistency(habits, completions, now),
    injuryBurden: injuryBurden(injuries),
    workoutLoad: trainingLoad(workouts, now).weeklyVolume,
    medicationDue: dueMedications(medications, medicationLogs, now).length > 0,
  };
}

export async function readiness(db: Database): Promise<Readiness> {
  return computeReadiness(await readinessInputs(db));
}

/** Per-habit streak info (derived, never stored). */
export async function habitStreaks(
  db: Database,
  tz = localZone(),
): Promise<(StreakInfo & { habitId: string })[]> {
  const now = wallClockNow(tz);
  const [habits, completions] = await Promise.all([repo.listHabits(db), repo.listCompletions(db)]);
  return habits
    .filter((h) => !h.archived)
    .map((h) => ({ habitId: h.id, ...computeStreaks(h, completionsFor(completions, h.id), now) }));
}

export async function summary(db: Database, tz = localZone()): Promise<LifeSummary> {
  const now = wallClockNow(tz);
  const [
    habits,
    completions,
    routines,
    routineCompletions,
    medications,
    medicationLogs,
    workouts,
    r,
  ] = await Promise.all([
    repo.listHabits(db),
    repo.listCompletions(db),
    repo.listRoutines(db),
    repo.listRoutineCompletions(db),
    repo.listMedications(db),
    repo.listMedicationLogs(db),
    repo.listWorkouts(db),
    readiness(db),
  ]);
  return buildSummary({
    habits,
    completions,
    routines,
    routineCompletions,
    medications,
    medicationLogs,
    workouts,
    readiness: r.score,
    now,
  });
}

export interface HabitCheck {
  id: string;
  name: string;
  frequency: string;
  target: number;
  due: boolean;
  done: boolean;
  /** Current streak — null when viewing a past day. */
  streak: number | null;
}

/** Every active habit for a day with its done state — what the Today and Habits checklists render. */
export async function checklist(
  db: Database,
  tz: string,
  date?: string,
): Promise<{ date: string; habits: HabitCheck[]; done: number; due: number }> {
  const today = todayInTimeZone(tz);
  const day = date ?? today;
  const isToday = day === today;
  const at = isToday ? wallClockNow(tz) : new Date(`${day}T12:00:00Z`);
  const [habits, completions] = await Promise.all([repo.listHabits(db), repo.listCompletions(db)]);
  const rows = habits
    .filter((h) => !h.archived)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((h) => {
      const mine = completionsFor(completions, h.id);
      return {
        id: h.id,
        name: h.name,
        frequency: h.frequency,
        target: h.target,
        due: isDue(h, at),
        done: mine.some((c) => c.date === day),
        streak: isToday ? computeStreaks(h, mine, at).current : null,
      };
    })
    .filter((h) => h.due || h.done);
  return { date: day, habits: rows, done: rows.filter((h) => h.done).length, due: rows.length };
}

export interface HabitWeek {
  /** Oldest first, ending today. */
  days: string[];
  habits: { id: string; name: string; done: boolean[]; due: boolean[] }[];
}

/** The last seven days of every active habit, for the week strip. */
export async function habitWeek(db: Database, tz: string): Promise<HabitWeek> {
  const today = new Date(`${todayInTimeZone(tz)}T12:00:00Z`);
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(today.getTime() - (6 - i) * 86_400_000).toISOString().slice(0, 10),
  );
  const [habits, completions] = await Promise.all([repo.listHabits(db), repo.listCompletions(db)]);
  return {
    days,
    habits: habits
      .filter((h) => !h.archived)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((h) => {
        const mine = new Set(completionsFor(completions, h.id).map((c) => c.date));
        return {
          id: h.id,
          name: h.name,
          done: days.map((d) => mine.has(d)),
          // Weekly and monthly habits can be done any day, so no single day counts as missed.
          due: days.map(
            (d) => h.frequency === "daily" && isApplicableDay(h, new Date(`${d}T12:00:00Z`)),
          ),
        };
      }),
  };
}
