"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Card, IconButton, Progress, Skeleton, Text } from "@myos/ui";
import { HABIT_SETS } from "@myos/core/life";
import { localDateISO } from "@myos/core/today";
import { PageContainer, PageContent } from "@/components/framework";
import { useToaster } from "@/lib/framework";
import { trpc } from "@/lib/trpc/client";
import { HabitChecklist, useHabitDay } from "@/components/today/HabitChecklist";
import { DayStrip, HabitProgress } from "./HabitWeek";
import { HabitEditor, type NewHabit } from "./HabitEditor";

/**
 * Habits — tap a day, tick what you did, see the week. With no habits yet the page is only about picking
 * a few to start with.
 */
export function HabitsHome() {
  const today = localDateISO();
  const [date, setDate] = useState(today);
  const [adding, setAdding] = useState(false);
  const utils = trpc.useUtils();
  const toaster = useToaster();
  const day = useHabitDay(date);
  const habits = trpc.life.listHabits.useQuery();
  const week = trpc.life.habitWeek.useQuery();
  const streaks = trpc.life.habitStreaks.useQuery();

  const refresh = () => utils.life.invalidate();
  const create = trpc.life.createHabit.useMutation({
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

  const add = async (list: NewHabit[]) => {
    try {
      // One after another, so they keep the order they were shown in.
      for (const h of list) await create.mutateAsync(h);
      toaster.success(
        list.length === 1 ? `Added “${list[0]!.name}”` : `Added ${list.length} habits`,
      );
    } catch {
      // The mutation already said what went wrong.
    }
    void refresh();
  };

  const active = (habits.data ?? []).filter((h) => !h.archived);
  const names = active.map((h) => h.name);
  const data = day.query.data;

  if (habits.isLoading || week.isLoading) {
    return (
      <PageContainer width="content">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  if (active.length === 0) {
    return (
      <PageContainer width="content">
        <PageContent className="w-full space-y-6 pb-8">
          <div className="flex flex-col gap-1">
            <Text asChild variant="display-m">
              <h1>Habits</h1>
            </Text>
            <Text variant="body-m" tone="muted">
              Small things you do often. Start with two or three; you can change them any time.
            </Text>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {HABIT_SETS.map((set) => (
              <Card key={set.name} padding="lg" className="flex flex-col gap-4">
                <Text asChild variant="heading-s">
                  <h2>{set.name}</h2>
                </Text>
                <ul className="flex flex-1 flex-col gap-2">
                  {set.habits.map((h) => (
                    <li key={h.name} className="flex items-center gap-2.5">
                      <span aria-hidden className="border-border size-4 rounded-full border-2" />
                      <Text variant="body-m">{h.name}</Text>
                    </li>
                  ))}
                </ul>
                <Button
                  variant="secondary"
                  disabled={create.isPending}
                  onClick={() => void add(set.habits)}
                >
                  <Plus size={15} aria-hidden /> Add these {set.habits.length}
                </Button>
              </Card>
            ))}
          </div>
          <Card padding="lg" className="flex flex-col gap-4">
            <Text asChild variant="heading-s">
              <h2>Make your own</h2>
            </Text>
            <HabitEditor onCreate={(h) => void add([h])} />
          </Card>
        </PageContent>
      </PageContainer>
    );
  }

  const label =
    date === today
      ? "Today"
      : new Date(`${date}T12:00:00`).toLocaleDateString([], { weekday: "long", day: "numeric" });

  return (
    <PageContainer width="content">
      <PageContent className="w-full space-y-5 pb-8">
        <div className="flex items-center justify-between gap-3">
          <Text asChild variant="display-m">
            <h1>Habits</h1>
          </Text>
          <Button variant="secondary" aria-expanded={adding} onClick={() => setAdding(!adding)}>
            {adding ? (
              "Done"
            ) : (
              <>
                <Plus size={15} aria-hidden /> Add habit
              </>
            )}
          </Button>
        </div>

        {adding ? (
          <Card padding="lg" className="flex flex-col gap-5">
            <HabitEditor existing={names} onCreate={(h) => void add([h])} />
            <div className="border-border flex flex-col border-t pt-3">
              <Text variant="body-s" tone="muted">
                Your habits
              </Text>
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
            </div>
          </Card>
        ) : null}

        <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
          <Card padding="lg" className="flex flex-col gap-4">
            {week.data ? <DayStrip week={week.data} selected={date} onSelect={setDate} /> : null}
            <div className="flex flex-col gap-2" aria-live="polite">
              <div className="flex items-baseline justify-between">
                <Text variant="heading-s">{label}</Text>
                {data && data.due > 0 ? (
                  <Text variant="body-s" tone="muted" className="tabular-nums">
                    {data.done === data.due ? "All done" : `${data.done} of ${data.due} done`}
                  </Text>
                ) : null}
              </div>
              {data && data.due > 0 ? <Progress value={(data.done / data.due) * 100} /> : null}
            </div>
            {day.query.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : data && data.habits.length > 0 ? (
              <HabitChecklist day={day} />
            ) : (
              <Text variant="body-m" tone="muted" className="block py-6 text-center">
                Nothing due this day.
              </Text>
            )}
          </Card>
          {week.data ? (
            <Card padding="lg" className="flex flex-col gap-1">
              <Text asChild variant="heading-s">
                <h2>Last 7 days</h2>
              </Text>
              <HabitProgress week={week.data} streaks={streaks.data ?? []} />
            </Card>
          ) : null}
        </div>
      </PageContent>
    </PageContainer>
  );
}
