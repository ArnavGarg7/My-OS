"use client";

import { Check, Flame } from "lucide-react";
import { Text, cn } from "@myos/ui";
import type { StreakInfo } from "@myos/core/life";

export interface HabitWeekData {
  days: string[];
  habits: { id: string; name: string; done: boolean[]; due: boolean[] }[];
}

const at = (date: string) => new Date(`${date}T12:00:00`);

/** Seven days to tap between, each filling up as its habits get done. */
export function DayStrip({
  week,
  selected,
  onSelect,
}: {
  week: HabitWeekData;
  selected: string;
  onSelect: (date: string) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {week.days.map((date, i) => {
        const counted = week.habits.filter((h) => h.due[i] || h.done[i]);
        const done = counted.filter((h) => h.done[i]).length;
        const full = counted.length > 0 && done === counted.length;
        const active = date === selected;
        const label = at(date).toLocaleDateString([], { weekday: "long", day: "numeric" });
        return (
          <button
            key={date}
            type="button"
            aria-pressed={active}
            aria-label={`${label}, ${done} of ${counted.length} done`}
            onClick={() => onSelect(date)}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-lg border py-2 transition-colors",
              active ? "border-accent bg-accent/10" : "hover:bg-elevated border-transparent",
            )}
          >
            <Text variant="caption" tone={active ? "default" : "subtle"}>
              {at(date).toLocaleDateString([], { weekday: "short" })}
            </Text>
            <span
              className={cn(
                "text-body-s flex size-8 items-center justify-center rounded-full border tabular-nums",
                full
                  ? "border-success bg-success text-on-accent"
                  : done > 0
                    ? "border-success text-fg"
                    : "border-border text-fg-muted",
              )}
            >
              {full ? <Check size={15} strokeWidth={3} aria-hidden /> : at(date).getDate()}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** How each habit is going: this week's days and the current run. */
export function HabitProgress({
  week,
  streaks,
}: {
  week: HabitWeekData;
  streaks: (StreakInfo & { habitId: string })[];
}) {
  const byId = new Map(streaks.map((s) => [s.habitId, s]));
  return (
    <ul className="divide-border divide-y">
      {week.habits.map((h) => {
        const count = h.done.filter(Boolean).length;
        const streak = byId.get(h.id)?.current ?? 0;
        return (
          <li key={h.id} className="flex items-center justify-between gap-3 py-3">
            <span className="flex min-w-0 flex-col">
              <Text variant="body-m" className="truncate">
                {h.name}
              </Text>
              <Text variant="caption" tone="subtle">
                {count === 0
                  ? "Not yet this week"
                  : `${count} ${count === 1 ? "day" : "days"} this week`}
              </Text>
            </span>
            <span className="flex shrink-0 items-center gap-3">
              {streak > 1 ? (
                <span
                  className="text-warning text-body-s flex items-center gap-1 tabular-nums"
                  aria-label={`${streak} in a row`}
                >
                  <Flame size={14} aria-hidden />
                  {streak}
                </span>
              ) : null}
              <span className="flex gap-1" aria-hidden>
                {h.done.map((d, i) => (
                  <span
                    key={week.days[i]}
                    className={cn(
                      "size-2.5 rounded-full",
                      d ? "bg-success" : "border-fg-subtle/50 border",
                    )}
                  />
                ))}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
