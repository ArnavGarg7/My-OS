import "server-only";
import {
  DEFAULT_GOALS,
  healthEngine,
  type HealthInput,
  type HealthSummary,
  type HealthSignals,
} from "@myos/core/health";
import { todayInTimeZone } from "@myos/core/today";
import type { Database } from "@myos/db";
import { getActiveGoals } from "../nutrition/repository";
import * as repo from "./repository";
import {
  bodyRowToMeasurement,
  dailyRowToDaily,
  hydrationRowToLog,
  nutritionRowToLog,
  sleepRowToSleep,
  workoutRowToWorkout,
} from "./mapper";

/**
 * Health summary/signals assembly (Sprint 2.9). Loads the day's logs + recent
 * history and runs the pure HealthEngine. Nothing derived is stored — every
 * read recomputes sleep score / recovery / readiness deterministically.
 */
const DAY_MS = 86_400_000;
const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export async function loadInput(
  db: Database,
  date: string,
  tz = localZone(),
  now = new Date(),
): Promise<HealthInput> {
  const dayStart = new Date(`${date}T00:00:00.000Z`);
  const twoDaysAgo = new Date(dayStart.getTime() - 2 * DAY_MS);

  const [
    dailyRow,
    sleepRows,
    workoutRows,
    recentRows,
    hydrationRows,
    nutritionRows,
    bodyRows,
    goals,
  ] = await Promise.all([
    repo.getDaily(db, date),
    repo.listSleep(db, 30),
    repo.listWorkouts(db, { date, tz }),
    repo.recentWorkouts(db, twoDaysAgo),
    repo.listHydration(db, date, tz),
    repo.listNutrition(db, date, tz),
    repo.listBody(db, 60),
    getActiveGoals(db).catch(() => undefined),
  ]);

  const sleepHistory = sleepRows.map(sleepRowToSleep);
  const latestSleep =
    sleepHistory.find((s) => todayInTimeZone(tz, new Date(s.wakeTime)) === date) ?? null;

  return {
    date,
    daily: dailyRow ? dailyRowToDaily(dailyRow) : null,
    latestSleep,
    sleepHistory,
    workouts: workoutRows.map(workoutRowToWorkout),
    recentWorkouts: recentRows.map(workoutRowToWorkout),
    hydration: hydrationRows.map(hydrationRowToLog),
    nutrition: nutritionRows.map(nutritionRowToLog),
    body: bodyRows.map(bodyRowToMeasurement),
    now,
    // One set of targets for the whole app: the ones set in Nutrition.
    ...(goals
      ? {
          goals: {
            ...DEFAULT_GOALS,
            waterMl: goals.waterMlTarget,
            calories: goals.calorieTarget,
            proteinG: goals.proteinTarget,
          },
        }
      : {}),
  };
}

export async function buildSummary(
  db: Database,
  date: string,
  now = new Date(),
  tz = localZone(),
): Promise<HealthSummary> {
  return healthEngine.summary(await loadInput(db, date, tz, now));
}

export async function buildSignals(
  db: Database,
  date: string,
  now = new Date(),
  tz = localZone(),
): Promise<HealthSignals> {
  return healthEngine.signals(await loadInput(db, date, tz, now));
}
