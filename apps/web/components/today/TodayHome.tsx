"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, Play, Plus } from "lucide-react";
import { Button, Card, Skeleton, Text, cn } from "@myos/ui";
import { isOpenStatus, type Task } from "@myos/core/task";
import { localDateISO } from "@myos/core/today";
import { PageContainer, PageContent } from "@/components/framework";
import { useToaster } from "@/lib/framework";
import { useFocusLauncher } from "@/lib/focus/use-focus-launcher";
import { useIdentity } from "@/lib/identity";
import { useOptionalTimeline } from "@/lib/timeline";
import { trpc } from "@/lib/trpc/client";
import { AddBox } from "./AddBox";
import { HabitChecklist, useHabitDay } from "./HabitChecklist";
import { TickRow } from "./OneTap";
import { WaterGlasses } from "./WaterGlasses";

/**
 * Today — the page the app opens on. Everything a normal day needs, each one tap: add something, tick
 * off what's due, tick habits, log water, say how you feel. The detailed briefing is a link away at
 * /today/briefing; nothing was removed, it just isn't in the way.
 */
type Part = "Morning" | "Afternoon" | "Evening";
const PARTS: Part[] = ["Morning", "Afternoon", "Evening"];

const partOf = (d: Date): Part =>
  d.getHours() < 12 ? "Morning" : d.getHours() < 17 ? "Afternoon" : "Evening";
const clock = (d: Date) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const greeting = (h: number) =>
  h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";

/** A task finished today stays on the list, ticked, so a mis-tap is one tap to undo. */
const finishedOn = (t: Task, day: string) =>
  t.status === "completed" && !!t.completedAt && localDateISO(new Date(t.completedAt)) === day;

export function TodayHome() {
  const router = useRouter();
  const { identity } = useIdentity();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    // Old links into the briefing's sections (/today#morning-plan) still land in the right place.
    if (window.location.hash.startsWith("#morning-")) {
      router.replace(`/today/briefing${window.location.hash}`);
    }
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, [router]);

  const name = identity?.preferences.displayName?.trim().split(/\s+/)[0];

  return (
    <PageContainer width="content" aurora>
      <PageContent className="w-full space-y-5 pb-8">
        <header>
          <Text variant="body-s" tone="muted" className="min-h-5">
            {now?.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}
          </Text>
          <Text asChild variant="display-m">
            <h1>
              {now ? greeting(now.getHours()) : "Hello"}
              {name ? `, ${name}` : ""}
            </h1>
          </Text>
        </header>

        <AddBox />

        {now ? (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <DayList now={now} />
            <div className="flex flex-col gap-5">
              <Habits />
              <Card padding="lg">
                <WaterGlasses />
              </Card>
              <Card padding="lg">
                <Energy />
              </Card>
            </div>
          </div>
        ) : (
          <Skeleton className="h-64 w-full" />
        )}

        {identity?.role === "owner" || identity?.preferences.extraPages?.includes("/dashboard") ? (
          <Link
            href="/today/briefing"
            className="text-fg-muted hover:text-fg text-body-s focus-visible:ring-ring inline-flex min-h-11 items-center gap-1.5 rounded-md outline-none focus-visible:ring-2"
          >
            See the full daily briefing <ArrowRight size={14} aria-hidden />
          </Link>
        ) : null}
      </PageContent>
    </PageContainer>
  );
}

function DayList({ now }: { now: Date }) {
  const today = localDateISO(now);
  const utils = trpc.useUtils();
  const timeline = useOptionalTimeline();
  const toaster = useToaster();
  const focus = useFocusLauncher();
  const input = { limit: 500 };
  const tasks = trpc.task.list.useQuery(input);
  const range = useMemo(() => {
    const start = new Date(`${today}T00:00:00`);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { from: start.toISOString(), to: end.toISOString() };
  }, [today]);
  const events = trpc.calendar.list.useQuery(range);

  const optimistic = (completed: boolean) => ({
    onMutate: async ({ id }: { id: string }) => {
      await utils.task.list.cancel(input);
      const previous = utils.task.list.getData(input);
      utils.task.list.setData(input, (list) =>
        list?.map((t) =>
          t.id === id
            ? {
                ...t,
                status: completed ? ("completed" as const) : ("not_started" as const),
                completedAt: completed ? new Date().toISOString() : null,
              }
            : t,
        ),
      );
      return { previous };
    },
    onError: (
      e: { message: string },
      _v: unknown,
      ctx: { previous: typeof tasks.data } | undefined,
    ) => {
      utils.task.list.setData(input, ctx?.previous);
      toaster.error("That didn't save", e.message);
    },
    onSettled: () => {
      void utils.task.list.invalidate();
      void utils.task.counts.invalidate();
      void utils.chief.now.invalidate();
    },
  });
  const complete = trpc.task.complete.useMutation({
    ...optimistic(true),
    onSuccess: (task) =>
      timeline.emit({
        kind: "task.completed",
        source: "task",
        title: task.title,
        meta: { id: task.id },
      }),
  });
  const reopen = trpc.task.update.useMutation(optimistic(false));
  const toggle = (t: Task) =>
    t.status === "completed"
      ? reopen.mutate({ id: t.id, status: "not_started" })
      : complete.mutate({ id: t.id });

  const groups = useMemo(() => {
    const all = (tasks.data ?? []).filter((t) => isOpenStatus(t.status) || finishedOn(t, today));
    const dueDay = (t: Task) => (t.dueAt ? localDateISO(new Date(t.dueAt)) : null);
    const byDue = (a: Task, b: Task) => (a.dueAt ?? "~").localeCompare(b.dueAt ?? "~");
    const forToday = all.filter((t) => dueDay(t) === today).sort(byDue);
    const undated = all.filter((t) => !t.dueAt);
    return {
      overdue: all.filter((t) => t.dueAt && dueDay(t)! < today).sort(byDue),
      parts: PARTS.map((part) => ({
        part,
        tasks: forToday.filter((t) => partOf(new Date(t.dueAt!)) === part),
        events: (events.data ?? []).filter((e) => partOf(new Date(e.startAt)) === part),
      })),
      undated: undated.slice(0, 5),
      undatedMore: Math.max(0, undated.length - 5),
      next: all
        .filter((t) => t.dueAt && dueDay(t)! > today && isOpenStatus(t.status))
        .sort(byDue)[0],
      finished: all.filter((t) => finishedOn(t, today)).length,
    };
  }, [tasks.data, events.data, today]);

  const row = (t: Task, meta: string | null, tone?: "danger") => (
    <TickRow
      key={t.id}
      done={t.status === "completed"}
      label={t.title}
      meta={meta}
      tone={tone}
      onToggle={() => toggle(t)}
      trailing={
        t.status === "completed" ? null : (
          <button
            type="button"
            aria-label={`Focus on ${t.title}`}
            title="Start a focus session"
            onClick={() =>
              focus.startFocusOnTask(t.id, {
                ...(t.projectId ? { projectId: t.projectId } : {}),
                ...(t.estimatedMinutes ? { plannedMinutes: t.estimatedMinutes } : {}),
              })
            }
            className="text-fg-subtle hover:text-accent hover:bg-overlay focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2"
          >
            <Play size={16} aria-hidden />
          </button>
        )
      }
    />
  );

  if (tasks.isLoading) return <Skeleton className="h-72 w-full" />;

  const nowPart = partOf(now);
  const planned = groups.parts.some((p) => p.tasks.length + p.events.length > 0);
  const empty = !planned && groups.overdue.length === 0 && groups.undated.length === 0;

  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <Text asChild variant="heading-m">
          <h2>Your day</h2>
        </Text>
        {groups.finished > 0 ? (
          <Text variant="body-s" tone="muted" className="tabular-nums">
            {groups.finished} done
          </Text>
        ) : null}
      </div>

      {tasks.isError ? (
        <Text variant="body-m" className="text-danger">
          Your tasks didn&apos;t load. Check your connection and reopen the app.
        </Text>
      ) : empty ? (
        <Text variant="body-m" tone="muted" className="py-6 text-center">
          Nothing planned. Add something above, or enjoy the free day.
        </Text>
      ) : null}

      {groups.overdue.length > 0 ? (
        <Group title="Overdue" tone="danger">
          {groups.overdue.map((t) =>
            row(
              t,
              new Date(t.dueAt!).toLocaleDateString([], { day: "numeric", month: "short" }),
              "danger",
            ),
          )}
        </Group>
      ) : null}

      {groups.parts.map(({ part, tasks: due, events: at }) =>
        due.length + at.length === 0 ? null : (
          <Group key={part} title={part} now={part === nowPart}>
            {at.map((e) => (
              <li key={e.id}>
                <Link
                  href="/calendar"
                  className="hover:bg-overlay focus-visible:ring-ring flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 outline-none focus-visible:ring-2"
                >
                  <CalendarDays size={18} aria-hidden className="text-info mx-[3px] shrink-0" />
                  <span className="text-body-m min-w-0 flex-1 break-words">{e.title}</span>
                  <span className="text-body-s text-fg-muted shrink-0 tabular-nums">
                    {e.allDay ? "All day" : clock(new Date(e.startAt))}
                  </span>
                </Link>
              </li>
            ))}
            {due.map((t) => {
              const at = new Date(t.dueAt!);
              return row(t, clock(at), at < now ? "danger" : undefined);
            })}
          </Group>
        ),
      )}

      {groups.undated.length > 0 ? (
        <Group title="Any time">
          {groups.undated.map((t) => row(t, null))}
          {groups.undatedMore > 0 ? (
            <li>
              <Link
                href="/tasks"
                className="text-fg-muted hover:text-fg text-body-s flex min-h-11 items-center px-2"
              >
                {groups.undatedMore} more in Tasks
              </Link>
            </li>
          ) : null}
        </Group>
      ) : null}

      {groups.next ? (
        <Text variant="body-s" tone="muted" className="border-border border-t pt-3">
          Next up: {groups.next.title},{" "}
          {new Date(groups.next.dueAt!).toLocaleDateString([], {
            weekday: "long",
            day: "numeric",
            month: "short",
          })}
        </Text>
      ) : null}
    </Card>
  );
}

function Group({
  title,
  tone,
  now,
  children,
}: {
  title: string;
  tone?: "danger";
  now?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <h3 className="mb-1 flex items-center gap-2">
        <span
          className={cn(
            "text-body-s font-medium",
            tone === "danger" ? "text-danger" : "text-fg-muted",
          )}
        >
          {title}
        </span>
        {now ? (
          <span className="bg-accent-muted text-accent-fg text-caption rounded-full px-2 py-0.5">
            Now
          </span>
        ) : null}
        <span aria-hidden className="bg-border h-px flex-1" />
      </h3>
      <ul className="flex flex-col">{children}</ul>
    </section>
  );
}

function Habits() {
  const day = useHabitDay();
  const data = day.query.data;
  return (
    <Card padding="lg" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <Text asChild variant="heading-m">
          <h2>Habits</h2>
        </Text>
        {data && data.due > 0 ? (
          <Text variant="body-s" tone="muted" className="tabular-nums">
            {data.done} of {data.due}
          </Text>
        ) : null}
      </div>
      {day.query.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : data && data.habits.length > 0 ? (
        <HabitChecklist day={day} />
      ) : (
        <Button asChild variant="secondary" className="min-h-11">
          <Link href="/habits">
            <Plus size={16} aria-hidden /> Pick your first habit
          </Link>
        </Button>
      )}
    </Card>
  );
}

const ENERGY = [
  { level: "low", label: "Low", note: "Go easy. Pick one small thing." },
  { level: "medium", label: "Okay", note: "Steady. One solid block of work is plenty." },
  { level: "high", label: "High", note: "A good day for the hard thing." },
] as const;

function Energy() {
  const utils = trpc.useUtils();
  const toaster = useToaster();
  const state = trpc.today.getState.useQuery({});
  const update = trpc.today.updateState.useMutation({
    onSettled: () => utils.today.getState.invalidate(),
    onError: (e) => toaster.error("That didn't save", e.message),
  });
  const current = update.isPending ? update.variables?.energyLevel : state.data?.energyLevel;
  const picked = ENERGY.find((e) => e.level === current);
  return (
    <div className="flex flex-col gap-2">
      <span id="energy-label" className="text-body-m font-medium">
        How&apos;s your energy?
      </span>
      <div role="radiogroup" aria-labelledby="energy-label" className="grid grid-cols-3 gap-2">
        {ENERGY.map((e) => (
          <button
            key={e.level}
            type="button"
            role="radio"
            aria-checked={current === e.level}
            onClick={() => update.mutate({ energyLevel: e.level })}
            className={cn(
              "focus-visible:ring-ring text-body-m min-h-11 rounded-lg border outline-none transition-colors focus-visible:ring-2",
              current === e.level
                ? "border-accent bg-accent-muted text-accent-fg"
                : "border-border text-fg-muted hover:bg-overlay hover:text-fg",
            )}
          >
            {e.label}
          </button>
        ))}
      </div>
      {picked ? (
        <Text variant="body-s" tone="muted">
          {picked.note}
        </Text>
      ) : null}
    </div>
  );
}
