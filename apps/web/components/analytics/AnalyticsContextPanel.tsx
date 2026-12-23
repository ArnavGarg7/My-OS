"use client";

import { BarChart3 } from "lucide-react";
import { Text } from "@myos/ui";
import { trpc } from "@/lib/trpc/client";
import { ScoreTile, TrendBadge } from "./AnalyticsCharts";

/**
 * Analytics context panel (Sprint 2.14). Shows the composite scoreboard, the
 * weekly trend and the headline stats — the "selected metric" breakdown for the
 * unified inspector.
 */
export function AnalyticsContextPanel() {
  const dashboard = trpc.analytics.dashboard.useQuery();
  const stats = trpc.analytics.statistics.useQuery({ type: "weekly" });
  const d = dashboard.data;

  return (
    <div className="flex flex-col gap-4 p-4">
      <span className="inline-flex items-center gap-1.5">
        <BarChart3 size={14} aria-hidden className="text-fg-subtle" />
        <Text variant="heading-s">Analytics</Text>
      </span>

      {d ? (
        <>
          <div className="flex items-center justify-between">
            <Text variant="body-s" tone="subtle">
              This week
            </Text>
            <TrendBadge direction={d.trend.direction} changePercent={d.trend.changePercent} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <ScoreTile
              label="Overall"
              score={d.scores.tracked.length > 0 ? d.scores.overall : null}
            />
            <ScoreTile
              label="Productivity"
              score={d.scores.tracked.includes("productivity") ? d.scores.productivity : null}
            />
            <ScoreTile
              label="Focus"
              score={d.scores.tracked.includes("focus") ? d.scores.focus : null}
            />
            <ScoreTile
              label="Health"
              score={d.scores.tracked.includes("health") ? d.scores.health : null}
            />
            <ScoreTile
              label="Goals"
              score={d.scores.tracked.includes("goals") ? d.scores.goals : null}
            />
            <ScoreTile
              label="Finance"
              score={d.scores.tracked.includes("finance") ? d.scores.finance : null}
            />
          </div>
        </>
      ) : (
        <Text variant="body-s" tone="subtle">
          Your metrics appear here as activity accumulates.
        </Text>
      )}

      {stats.data ? (
        <Text variant="caption" tone="subtle">
          {stats.data.totalEvents} events · {stats.data.activeDays} active days · ~
          {stats.data.averageEventsPerDay}/day
        </Text>
      ) : null}
    </div>
  );
}
