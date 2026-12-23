"use client";

import type { ReportType } from "@myos/core/analytics";
import { Text } from "@myos/ui";
import { trpc } from "@/lib/trpc/client";
import { MetricBar } from "./AnalyticsCharts";

const sourceLabel = (s: string) =>
  s === "life" ? "Habits & routines" : s.charAt(0).toUpperCase() + s.slice(1);

/**
 * AnalyticsTimeline (Sprint 2.14). Activity distribution derived from the
 * Timeline via analytics.timeline — event volume by source + peak day. Analytics
 * never recomputes; it reads the Timeline aggregate.
 */
export function AnalyticsTimeline({ period }: { period: ReportType }) {
  const q = trpc.analytics.timeline.useQuery({ type: period });
  const t = q.data;
  if (!t) return null;
  if (t.totalEvents === 0) {
    return (
      <Text variant="body-m" tone="muted">
        Nothing logged in this period.
      </Text>
    );
  }
  const bars = Object.entries(t.bySource)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));

  return (
    <div className="flex flex-col gap-3">
      <MetricBar label="Things logged" value={t.totalEvents} />
      <MetricBar label="Daily average" value={t.dailyAverage} />
      <MetricBar label="Active days" value={t.activeDays} />
      {t.peakDay ? (
        <Text variant="caption" tone="subtle">
          Busiest day: {t.peakDay.date} ({t.peakDay.count})
        </Text>
      ) : null}
      <div className="flex flex-col gap-2 pt-2">
        <Text variant="label" tone="subtle">
          Where it came from
        </Text>
        {bars.map((b) => (
          <MetricBar
            key={b.label}
            label={sourceLabel(b.label)}
            value={b.value}
            percent={(b.value / t.totalEvents) * 100}
          />
        ))}
      </div>
    </div>
  );
}
