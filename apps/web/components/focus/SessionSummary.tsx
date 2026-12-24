"use client";

import { Card, Text, cn } from "@myos/ui";
import type { FocusMetrics, FocusSession } from "@myos/core/focus";
import { localDateISO } from "@myos/core/today";
import { QuickStats } from "@/components/framework";
import { formatMinutes, sessionMinutes } from "./format";

/** Focused minutes for each of the last seven days, oldest first. */
export function weekMinutes(sessions: FocusSession[], now = new Date()) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (6 - i));
    return {
      date: localDateISO(d),
      label: d.toLocaleDateString([], { weekday: "short" }),
      minutes: 0,
    };
  });
  for (const s of sessions) {
    if (!s.endedAt) continue;
    const day = days.find((d) => d.date === localDateISO(new Date(s.endedAt!)));
    if (day) day.minutes += sessionMinutes(s);
  }
  return days;
}

/** How focusing is going: the week as bars and what stands out today. Hidden until there is a session. */
export function SessionSummary({
  metrics,
  sessions,
}: {
  metrics: FocusMetrics | null;
  sessions: FocusSession[];
}) {
  const days = weekMinutes(sessions);
  const total = days.reduce((n, d) => n + d.minutes, 0);
  if (total === 0) return null;
  const max = Math.max(...days.map((d) => d.minutes));

  return (
    <Card padding="lg" className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-3">
        <Text asChild variant="heading-s">
          <h2>Last 7 days</h2>
        </Text>
        <Text variant="body-m" className="tabular-nums">
          {formatMinutes(total)}
        </Text>
      </div>
      <ol className="grid grid-cols-7 gap-2">
        {days.map((d, i) => (
          <li
            key={d.date}
            className="flex flex-col items-center gap-1.5"
            aria-label={`${d.label}: ${formatMinutes(d.minutes)}`}
          >
            <span className="flex h-24 w-full items-end justify-center">
              <span
                className={cn(
                  "w-full max-w-8 rounded-md",
                  d.minutes === 0 ? "bg-elevated" : i === 6 ? "bg-accent" : "bg-accent/50",
                )}
                style={{ height: d.minutes === 0 ? 4 : `${Math.max(8, (d.minutes / max) * 100)}%` }}
              />
            </span>
            <Text variant="caption" tone={i === 6 ? "default" : "subtle"}>
              {d.label}
            </Text>
          </li>
        ))}
      </ol>
      {metrics ? (
        <QuickStats
          items={[
            {
              label: "Today",
              value: days[6]!.minutes,
              text: formatMinutes(days[6]!.minutes),
            },
            {
              label: "Longest today",
              value: metrics.longestSessionMinutes,
              text: formatMinutes(metrics.longestSessionMinutes),
            },
            { label: "Interruptions", value: metrics.interruptions },
          ]}
        />
      ) : null}
    </Card>
  );
}
