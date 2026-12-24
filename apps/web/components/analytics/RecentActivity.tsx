"use client";

import { useState } from "react";
import { Card, Text, cn } from "@myos/ui";
import { trpc } from "@/lib/trpc/client";

const KINDS = [
  { key: "tasks", label: "Tasks done", href: "/tasks" },
  { key: "habits", label: "Habits ticked", href: "/habits" },
  { key: "focusMinutes", label: "Focus time", href: "/focus" },
  { key: "events", label: "Events", href: "/calendar" },
  { key: "journal", label: "Journal entries", href: "/journal" },
] as const;
type Key = (typeof KINDS)[number]["key"];

const show = (key: Key, n: number) =>
  key !== "focusMinutes" ? String(n) : n < 60 ? `${n}m` : `${Math.floor(n / 60)}h ${n % 60}m`;

/**
 * The last seven days against the seven before: plain counts, so it is useful from the first task on.
 * Tap a number to see its days. Kinds with nothing in two weeks are left out.
 */
export function RecentActivity() {
  const days = trpc.analytics.recent.useQuery().data?.days;
  const [picked, setPicked] = useState<Key | null>(null);
  if (!days) return null;

  const before = days.slice(0, 7);
  const now = days.slice(7);
  const sum = (list: typeof days, key: Key) => list.reduce((n, d) => n + d[key], 0);
  const kinds = KINDS.map((k) => ({
    ...k,
    now: sum(now, k.key),
    before: sum(before, k.key),
  })).filter((k) => k.now + k.before > 0);
  if (kinds.length === 0) return null;
  const current = kinds.find((k) => k.key === picked) ?? kinds[0]!;
  const max = Math.max(1, ...now.map((d) => d[current.key]));

  return (
    <Card padding="lg" className="flex flex-col gap-6">
      <Text asChild variant="heading-s">
        <h2>Last 7 days</h2>
      </Text>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {kinds.map((k) => {
          const change = k.now - k.before;
          const active = k.key === current.key;
          return (
            <button
              key={k.key}
              type="button"
              aria-pressed={active}
              onClick={() => setPicked(k.key)}
              className={cn(
                "flex flex-col gap-0.5 rounded-lg border p-3 text-left transition-colors",
                active ? "border-accent bg-accent/10" : "border-border hover:bg-elevated",
              )}
            >
              <Text variant="body-s" tone="muted">
                {k.label}
              </Text>
              <Text variant="heading-m" className="tabular-nums">
                {show(k.key, k.now)}
              </Text>
              <Text variant="caption" tone="subtle">
                {change === 0
                  ? "Same as the week before"
                  : `${show(k.key, Math.abs(change))} ${change > 0 ? "more" : "fewer"} than before`}
              </Text>
            </button>
          );
        })}
      </div>
      <ol className="grid grid-cols-7 gap-2" aria-label={`${current.label}, day by day`}>
        {now.map((d, i) => {
          const n = d[current.key];
          const day = new Date(`${d.date}T12:00:00`).toLocaleDateString([], { weekday: "short" });
          return (
            <li
              key={d.date}
              className="flex flex-col items-center gap-1.5"
              aria-label={`${day}: ${show(current.key, n)}`}
            >
              <Text variant="caption" tone="subtle" className="h-4 tabular-nums">
                {n > 0 ? show(current.key, n) : ""}
              </Text>
              <span className="flex h-28 w-full items-end justify-center">
                <span
                  className={cn(
                    "w-full max-w-12 rounded-md",
                    n === 0 ? "bg-elevated" : i === 6 ? "bg-accent" : "bg-accent/50",
                  )}
                  style={{ height: n === 0 ? 4 : `${Math.max(8, (n / max) * 100)}%` }}
                />
              </span>
              <Text variant="caption" tone={i === 6 ? "default" : "subtle"}>
                {day}
              </Text>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
