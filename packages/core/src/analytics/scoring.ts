import { OVERALL_WEIGHTS } from "./constants";
import { clampScore } from "./metrics";
import { computeFocus, computeProductivity } from "./productivity";
import { computePlanner } from "./planner";
import { computeHealth } from "./health";
import { computeFinance } from "./finance";
import { computeGoals } from "./goals";
import { computeJournal } from "./journal";
import type { AnalyticsContext, ScoreArea, ScoreBoard } from "./types";
import type { TimelineEvent } from "../timeline";

/**
 * Scoring engine (Sprint 2.14). Composes the per-domain 0–100 scores into a
 * single weighted `ScoreBoard` (overall = weighted mean of the areas that have data). Deterministic — the
 * weights live in constants so the number is reproducible and explainable.
 */
export function computeScores(
  events: TimelineEvent[],
  spanDays: number,
  ctx: Pick<AnalyticsContext, "health" | "finance" | "goals" | "planner" | "journal">,
): ScoreBoard {
  const work = computeProductivity(events, ctx.planner);
  const focusMetrics = computeFocus(events);
  const plannerMetrics = computePlanner(ctx.planner);
  const goalMetrics = computeGoals(events, spanDays, ctx.goals);
  const journalMetrics = computeJournal(events, spanDays, ctx.journal);

  const scores: Record<ScoreArea, number> = {
    productivity: work.score,
    focus: focusMetrics.score,
    planner: plannerMetrics.accuracy,
    health: computeHealth(ctx.health).score,
    goals: goalMetrics.score,
    finance: computeFinance(ctx.finance).score,
    journal: journalMetrics.score,
  };

  const hasData: Record<ScoreArea, boolean> = {
    productivity:
      work.tasksCompleted + work.tasksCreated + work.decisionsCompleted + work.focusBlocks > 0,
    focus: focusMetrics.focusBlocks > 0,
    planner: plannerMetrics.blocksTotal > 0,
    health: ctx.health !== undefined && ctx.health.hasData !== false,
    goals: goalMetrics.activeCount > 0,
    finance: ctx.finance !== undefined && ctx.finance.hasData !== false,
    journal: journalMetrics.entries > 0 || (ctx.journal?.reflectionCount ?? 0) > 0,
  };

  const tracked = (Object.keys(scores) as ScoreArea[]).filter((area) => hasData[area]);
  const weight = tracked.reduce((sum, area) => sum + OVERALL_WEIGHTS[area], 0);
  const total = tracked.reduce((sum, area) => sum + scores[area] * OVERALL_WEIGHTS[area], 0);

  return { ...scores, overall: weight > 0 ? clampScore(total / weight) : 0, tracked };
}
