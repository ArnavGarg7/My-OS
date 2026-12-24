"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Input, Text, cn } from "@myos/ui";
import { HABIT_SUGGESTIONS, type HabitFrequency } from "@myos/core/life";

type Often = "daily" | "days" | "weekly" | "monthly";
const OFTEN: { key: Often; label: string }[] = [
  { key: "daily", label: "Every day" },
  { key: "days", label: "Some days" },
  { key: "weekly", label: "Once a week" },
  { key: "monthly", label: "Once a month" },
];
/** Monday first; the values are the 0 (Sunday) to 6 the app stores. */
const DAYS = [
  { value: 1, short: "M", label: "Monday" },
  { value: 2, short: "T", label: "Tuesday" },
  { value: 3, short: "W", label: "Wednesday" },
  { value: 4, short: "T", label: "Thursday" },
  { value: 5, short: "F", label: "Friday" },
  { value: 6, short: "S", label: "Saturday" },
  { value: 0, short: "S", label: "Sunday" },
];

export interface NewHabit {
  name: string;
  frequency?: HabitFrequency;
  daysOfWeek?: number[];
}

const chip = (on: boolean) =>
  cn(
    "text-body-s min-h-9 rounded-full border px-3",
    on
      ? "border-accent bg-accent/10 text-accent"
      : "border-border text-fg-muted hover:border-accent hover:bg-elevated",
  );

/** Add a habit: type it, or tap a common one. `existing` hides the ones already on the list. */
export function HabitEditor({
  onCreate,
  existing = [],
}: {
  onCreate: (input: NewHabit) => void;
  existing?: string[];
}) {
  const [name, setName] = useState("");
  const [often, setOften] = useState<Often>("daily");
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const suggestions = HABIT_SUGGESTIONS.filter((s) => !existing.includes(s.name));
  const ready = name.trim() !== "" && (often !== "days" || days.length > 0);

  const add = () => {
    if (!ready) return;
    onCreate({
      name: name.trim(),
      frequency: often === "days" ? "daily" : often,
      ...(often === "days" ? { daysOfWeek: days } : {}),
    });
    setName("");
  };

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <div className="flex items-center gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New habit…"
            aria-label="Habit name"
            className="min-w-0 flex-1"
          />
          <Button type="submit" disabled={!ready}>
            Add
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="How often">
          {OFTEN.map((o) => (
            <button
              key={o.key}
              type="button"
              aria-pressed={often === o.key}
              onClick={() => setOften(o.key)}
              className={chip(often === o.key)}
            >
              {o.label}
            </button>
          ))}
        </div>
        {often === "days" ? (
          <div className="flex gap-1.5" role="group" aria-label="Which days">
            {DAYS.map((d) => (
              <button
                key={d.value}
                type="button"
                aria-label={d.label}
                aria-pressed={days.includes(d.value)}
                onClick={() =>
                  setDays(
                    days.includes(d.value) ? days.filter((x) => x !== d.value) : [...days, d.value],
                  )
                }
                className={cn(chip(days.includes(d.value)), "w-9 px-0")}
              >
                {d.short}
              </button>
            ))}
          </div>
        ) : null}
      </form>

      {suggestions.length > 0 ? (
        <div className="flex flex-col gap-2">
          <Text variant="body-s" tone="muted">
            Or tap one to add it
          </Text>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => onCreate({ name: s.name, frequency: s.frequency })}
                className="border-border text-body-s hover:border-accent hover:bg-elevated inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3"
              >
                <Plus size={13} aria-hidden className="text-fg-subtle" />
                {s.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
