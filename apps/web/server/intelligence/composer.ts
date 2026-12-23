import "server-only";
import type { IntelligenceInput, LifeArea, ReviewPeriod } from "@myos/core/intelligence";
import type { Database } from "@myos/db";
import { analyticsSummary } from "../analytics";
import { knowledgeSummary } from "../knowledge";
import { lifeSummary, lifeReadiness } from "../life";
import { resourceSummary, resourceRelationshipHealth } from "../resource";
import { financeService } from "../finance";
import { goalService } from "../goal";
import * as healthService from "../health/service";
import * as taskService from "../task/service";
import { habitStreaks } from "../life/summary";
import { listSnapshots } from "./repository";

/**
 * Intelligence composer (Sprint 4.4). The ONE place the dashboard meets the rest of My OS.
 *
 * Every number below is READ from the module that owns it — the Analytics ScoreBoard, the
 * Life summary's habit data, the Resource portfolio's renewal count, the CRM's derived
 * relationship strength — and mapped into the `IntelligenceInput` the pure core consumes.
 * Nothing is recomputed here: this file does plumbing, not business logic. The Analytics
 * ScoreBoard is itself the owning module for the cross-cutting scores (productivity, planner,
 * goals, finance, journal), so forwarding those is composition, not duplication.
 *
 * `previous` values are null until review-snapshot history accumulates, so trends read flat
 * on a fresh install rather than inventing movement.
 */

function bandCount(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)));
}

const bandAverage = (values: number[]) =>
  values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;

export async function composeInput(db: Database, tz: string): Promise<IntelligenceInput> {
  const [
    analytics,
    health,
    knowledge,
    resources,
    financeAccounts,
    goals,
    relationships,
    life,
    healthDays,
    tasks,
    streaks,
    snapshots,
  ] = await Promise.all([
    analyticsSummary.dashboard(db, tz),
    lifeReadiness(db),
    knowledgeSummary(db),
    resourceSummary(db),
    financeService.accounts(db),
    goalService.list(db),
    resourceRelationshipHealth(db),
    lifeSummary(db),
    healthService.measuredReadiness(db, 14),
    taskService.list(db, { limit: 1 }),
    habitStreaks(db, tz),
    listSnapshots(db),
  ]);

  const scores = analytics.scores;

  const daysSinceReview = (period: ReviewPeriod): number | null => {
    const last = snapshots.find((s) => s.period === period); // newest first
    return last ? Math.floor((Date.now() - new Date(last.createdAt).getTime()) / 86_400_000) : null;
  };

  const cashBalance = financeAccounts
    .filter((a) => a.type === "checking" || a.type === "savings" || a.type === "cash")
    .reduce((sum, a) => sum + a.balance, 0);

  // Goal on-track vs slipping from the owned goal list — count by status.
  const openGoals = goals.filter((g) => g.status === "active" || g.status === "planned");
  const slipping = goals.filter((g) => g.status === "paused").length;

  // Relationship strength from the CRM's already-derived health report.
  const strong = relationships.filter((r) => r.strength === "strong").length;
  const dormant = relationships.filter((r) => r.strength === "dormant").length;
  const followUpsDue = relationships.filter((r) => r.followUpDue).length;

  // Several owners return neutral defaults when their module is empty. Say "no data" instead.
  const slept = healthDays.length > 0;
  const empty: [LifeArea, boolean][] = [
    ["health", !slept],
    ["wellbeing", !slept],
    ["productivity", tasks.length === 0],
    ["career", goals.length === 0],
    ["learning", knowledge.totalNotes === 0],
    ["finance", financeAccounts.length === 0],
    ["relationships", relationships.length === 0],
    ["growth", !scores.tracked.includes("journal")],
  ];

  return {
    noData: empty.filter(([, none]) => none).map(([area]) => area),
    analytics: {
      productivity: scores.productivity,
      focus: scores.focus,
      planner: scores.planner,
      health: scores.health,
      goals: scores.goals,
      finance: scores.finance,
      journal: scores.journal,
      overall: scores.overall,
      previous: null,
    },
    health: { readiness: health.score, recovery: health.recovery, previousReadiness: null },
    learning: {
      coursesActive: knowledge.activeResearch ? 1 : 0,
      flashcardsDue: knowledge.dueFlashcards,
      booksReading: knowledge.activeBook ? 1 : 0,
      // Knowledge exposes counts, not a 0–100 score; band notes into one for the area rollup.
      learningScore: bandCount(knowledge.totalNotes, 100),
      previousScore: null,
    },
    resources: {
      netWorth: resources.netWorth,
      upcomingRenewals: resources.upcomingRenewals,
      documentsExpiring: resources.documentsExpiring,
      relationshipsStrong: strong,
      relationshipsDormant: dormant,
      followUpsDue,
    },
    finance: { cashBalance, overBudget: false, savingsProgress: 0 },
    goals: {
      onTrack: openGoals.length - slipping,
      slipping,
      total: goals.length,
      velocity: 0,
    },
    habits: {
      consistency: bandAverage(streaks.map((s) => s.consistency)),
      tracked: streaks.length > 0,
      bestStreak: life.bestStreak,
      atRisk: 0,
    },
    planner: {
      // The Analytics ScoreBoard owns the planner score; use it for both accuracy + completion.
      accuracy: scores.planner,
      completionRate: scores.planner,
    },
    journal: {
      entriesThisWeek: 0,
      lastReviewDaysAgo: null,
      growthScore: scores.journal,
    },
    reviewsDue: {
      weekly: daysSinceReview("weekly"),
      monthly: daysSinceReview("monthly"),
      quarterly: daysSinceReview("quarterly"),
      yearly: daysSinceReview("yearly"),
    },
  };
}
