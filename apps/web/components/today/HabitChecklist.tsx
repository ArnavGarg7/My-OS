"use client";

import { Flame } from "lucide-react";
import { localDateISO } from "@myos/core/today";
import { useToaster } from "@/lib/framework";
import { useOptionalTimeline } from "@/lib/timeline";
import { trpc } from "@/lib/trpc/client";
import { TickRow } from "./OneTap";

/** Today's habits (or another day's), one tap each. The tick shows at once and rolls back if it fails. */
export function useHabitDay(date?: string) {
  const utils = trpc.useUtils();
  const toaster = useToaster();
  const timeline = useOptionalTimeline();
  const input = date && date !== localDateISO() ? { date } : undefined;
  const query = trpc.life.today.useQuery(input);

  const options = (done: boolean) => ({
    onMutate: async ({ id }: { id: string }) => {
      await utils.life.today.cancel(input);
      const previous = utils.life.today.getData(input);
      utils.life.today.setData(input, (day) =>
        day
          ? {
              ...day,
              done: day.done + (done ? 1 : -1),
              habits: day.habits.map((h) => (h.id === id ? { ...h, done } : h)),
            }
          : day,
      );
      return { previous };
    },
    onError: (
      e: { message: string },
      _v: unknown,
      ctx: { previous: typeof query.data } | undefined,
    ) => {
      utils.life.today.setData(input, ctx?.previous);
      toaster.error("That didn't save", e.message);
    },
    onSettled: () => {
      void utils.life.today.invalidate();
      void utils.life.habitStreaks.invalidate();
      void utils.life.habitWeek.invalidate();
      void utils.life.summary.invalidate();
    },
  });
  const complete = trpc.life.completeHabit.useMutation({
    ...options(true),
    onSuccess: (_done, { id }) =>
      timeline.emit({
        kind: "life_habit.completed",
        source: "life",
        title: query.data?.habits.find((h) => h.id === id)?.name ?? "Habit",
        meta: { id },
      }),
  });
  const undo = trpc.life.uncompleteHabit.useMutation(options(false));

  return {
    query,
    toggle: (id: string, done: boolean) => {
      const vars = { id, ...(date ? { date } : {}) };
      if (done) undo.mutate(vars);
      else complete.mutate(vars);
    },
  };
}

export function HabitChecklist({ day }: { day: ReturnType<typeof useHabitDay> }) {
  return (
    <ul className="flex flex-col">
      {(day.query.data?.habits ?? []).map((h) => (
        <TickRow
          key={h.id}
          done={h.done}
          label={h.name}
          onToggle={() => day.toggle(h.id, h.done)}
          trailing={
            h.streak && h.streak > 1 ? (
              <span
                className="text-warning text-body-s flex shrink-0 items-center gap-1 pr-2 tabular-nums"
                aria-label={`${h.streak} day streak`}
              >
                <Flame size={14} aria-hidden />
                {h.streak}
              </span>
            ) : null
          }
        />
      ))}
    </ul>
  );
}
