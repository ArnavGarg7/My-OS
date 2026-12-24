"use client";

import { useState } from "react";
import { CalendarClock, ListChecks, Plus } from "lucide-react";
import { Button, Card, Input, Text } from "@myos/ui";
import { selectOpen } from "@myos/core/task";
import { useToaster } from "@/lib/framework";
import { trpc } from "@/lib/trpc/client";
import type { usePlanner } from "./use-planner";

const SHOWN = 6;
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/**
 * The planner before there is a plan: what it will work with (open tasks, today's events) and the button
 * that turns them into a day. Tasks can be added right here, because without any there is nothing to plan.
 */
export function PlannerStart({ planner }: { planner: ReturnType<typeof usePlanner> }) {
  const utils = trpc.useUtils();
  const toaster = useToaster();
  const [title, setTitle] = useState("");
  const [dayStart] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const tasks = selectOpen(trpc.task.list.useQuery({ limit: 100 }).data ?? []);
  const events = (
    trpc.calendar.list.useQuery({
      from: dayStart.toISOString(),
      to: new Date(dayStart.getTime() + 86_400_000 - 1).toISOString(),
    }).data ?? []
  ).filter((e) => e.status !== "cancelled" && !e.allDay);
  const create = trpc.task.create.useMutation({
    onSuccess: () => {
      setTitle("");
      void utils.task.invalidate();
    },
    onError: (e) => toaster.error("Couldn't add the task", e.message),
  });

  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const ready = tasks.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Text asChild variant="display-m">
            <h1>Plan your day</h1>
          </Text>
          <Text variant="body-m" tone="muted">
            {ready
              ? `Fits ${count(tasks.length, "task")} around ${events.length === 0 ? "a free day" : count(events.length, "event")}.`
              : "Add what you want to get done, and it finds the time."}
          </Text>
        </div>
        <Button size="lg" onClick={planner.generate} loading={planner.pending} disabled={!ready}>
          Plan my day
        </Button>
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <Card padding="lg" className="flex flex-col gap-4">
          <span className="flex items-center gap-2">
            <ListChecks size={17} aria-hidden className="text-accent" />
            <Text asChild variant="heading-s">
              <h2>To fit in</h2>
            </Text>
          </span>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (title.trim()) create.mutate({ title: title.trim() });
            }}
          >
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add a task…"
              aria-label="Task to plan"
              className="min-w-0 flex-1"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={!title.trim() || create.isPending}
              aria-label="Add task"
            >
              <Plus size={16} aria-hidden />
            </Button>
          </form>
          {ready ? (
            <ul className="divide-border divide-y">
              {tasks.slice(0, SHOWN).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Text variant="body-m" className="truncate">
                    {t.title}
                  </Text>
                  {t.estimatedMinutes ? (
                    <Text variant="caption" tone="subtle" className="shrink-0">
                      {t.estimatedMinutes} min
                    </Text>
                  ) : null}
                </li>
              ))}
              {tasks.length > SHOWN ? (
                <li className="pt-2.5">
                  <Text variant="body-s" tone="subtle">
                    and {tasks.length - SHOWN} more
                  </Text>
                </li>
              ) : null}
            </ul>
          ) : null}
        </Card>

        <Card padding="lg" className="flex flex-col gap-4">
          <span className="flex items-center gap-2">
            <CalendarClock size={17} aria-hidden className="text-accent" />
            <Text asChild variant="heading-s">
              <h2>Already today</h2>
            </Text>
          </span>
          {events.length === 0 ? (
            <Text variant="body-m" tone="muted">
              No events. The whole day is free.
            </Text>
          ) : (
            <ul className="divide-border divide-y">
              {events.map((e) => (
                <li key={`${e.id}-${e.startAt}`} className="flex items-baseline gap-3 py-2.5">
                  <Text variant="body-s" tone="muted" className="w-20 shrink-0 tabular-nums">
                    {time(e.startAt)}
                  </Text>
                  <Text variant="body-m" className="truncate">
                    {e.title}
                  </Text>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
