"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { Card, IconButton, Skeleton, Text } from "@myos/ui";
import { localDateISO } from "@myos/core/today";
import { PageContainer, PageContent } from "@/components/framework";
import { useToaster } from "@/lib/framework";
import { trpc } from "@/lib/trpc/client";
import { HabitChecklist, useHabitDay } from "@/components/today/HabitChecklist";
import { HabitCalendar } from "./HabitCalendar";
import { HabitEditor } from "./HabitEditor";

const shift = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDateISO(d);
};

/**
 * Habits — tick today's (or a day you forgot), see how it's going, add another. Deeper tools (routines,
 * streak detail) stay on the Life page.
 */
export function HabitsHome() {
  const today = localDateISO();
  const [date, setDate] = useState(today);
  const utils = trpc.useUtils();
  const toaster = useToaster();
  const day = useHabitDay(date);
  const habits = trpc.life.listHabits.useQuery();
  const streaks = trpc.life.habitStreaks.useQuery();

  const refresh = () => utils.life.invalidate();
  const create = trpc.life.createHabit.useMutation({
    onSuccess: (h) => {
      void refresh();
      toaster.success(`Added “${h.name}”`);
    },
    onError: (e) => toaster.error("Couldn't add the habit", e.message),
  });
  // Archive, not delete: the history stays, so nothing is lost by a mis-tap.
  const archive = trpc.life.updateHabit.useMutation({
    onSuccess: (h) => {
      void refresh();
      toaster.success(`Removed “${h.name}”`, "Its history is kept.");
    },
    onError: (e) => toaster.error("Couldn't remove it", e.message),
  });

  const active = (habits.data ?? []).filter((h) => !h.archived);
  const data = day.query.data;
  const label =
    date === today
      ? "Today"
      : date === shift(today, -1)
        ? "Yesterday"
        : new Date(`${date}T12:00:00`).toLocaleDateString([], {
            weekday: "short",
            day: "numeric",
            month: "short",
          });

  return (
    <PageContainer width="content">
      <PageContent className="w-full space-y-5 pb-8">
        <Text asChild variant="display-m">
          <h1>Habits</h1>
        </Text>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card padding="lg" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <IconButton
                variant="ghost"
                aria-label="Previous day"
                onClick={() => setDate(shift(date, -1))}
                className="size-11"
              >
                <ChevronLeft size={18} aria-hidden />
              </IconButton>
              <div className="text-center" aria-live="polite">
                <Text className="block" variant="heading-s">
                  {label}
                </Text>
                {data && data.due > 0 ? (
                  <Text variant="body-s" tone="muted" className="block tabular-nums">
                    {data.done} of {data.due} done
                  </Text>
                ) : null}
              </div>
              <IconButton
                variant="ghost"
                aria-label="Next day"
                disabled={date >= today}
                onClick={() => setDate(shift(date, 1))}
                className="size-11"
              >
                <ChevronRight size={18} aria-hidden />
              </IconButton>
            </div>
            {day.query.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : data && data.habits.length > 0 ? (
              <HabitChecklist day={day} />
            ) : (
              <Text variant="body-m" tone="muted" className="py-6 text-center">
                {active.length === 0
                  ? "No habits yet. Pick one to start."
                  : "Nothing due this day."}
              </Text>
            )}
          </Card>

          <div className="flex flex-col gap-5">
            <Card padding="lg" className="flex flex-col gap-3">
              <Text asChild variant="heading-s">
                <h2>Add a habit</h2>
              </Text>
              <HabitEditor onCreate={(h) => create.mutate(h)} />
            </Card>
            {active.length > 0 ? (
              <Card padding="lg" className="flex flex-col gap-3">
                <HabitCalendar habits={active} streaks={streaks.data ?? []} />
                <details>
                  <summary className="text-fg-muted hover:text-fg text-body-s flex min-h-11 cursor-pointer items-center">
                    Remove a habit
                  </summary>
                  <ul className="flex flex-col">
                    {active.map((h) => (
                      <li key={h.id} className="flex items-center justify-between gap-2">
                        <Text variant="body-m">{h.name}</Text>
                        <IconButton
                          variant="ghost"
                          aria-label={`Remove ${h.name}`}
                          onClick={() => archive.mutate({ id: h.id, archived: true })}
                          className="size-11"
                        >
                          <Trash2 size={16} aria-hidden />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                </details>
              </Card>
            ) : null}
          </div>
        </div>
      </PageContent>
    </PageContainer>
  );
}
