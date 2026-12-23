"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button, Input, Text } from "@myos/ui";

const STARTERS = [
  {
    name: "Morning routine",
    steps: [
      { title: "Drink water", durationMinutes: 2 },
      { title: "Stretch", durationMinutes: 10 },
      { title: "Plan the day", durationMinutes: 5 },
    ],
  },
  {
    name: "Evening routine",
    steps: [
      { title: "Tidy up", durationMinutes: 10 },
      { title: "Pack for tomorrow", durationMinutes: 5 },
      { title: "Read", durationMinutes: 15 },
    ],
  },
  {
    name: "Study session",
    steps: [
      { title: "Put the phone away", durationMinutes: 1 },
      { title: "Study", durationMinutes: 50 },
      { title: "Break", durationMinutes: 10 },
    ],
  },
];

/**
 * RoutineBuilder (Sprint 4.2). Compose a routine from ordered steps. The routine
 * definition is the single source of truth; the Planner materializes it separately.
 */
export function RoutineBuilder({
  onCreate,
}: {
  onCreate: (input: {
    name: string;
    steps?: { title: string; durationMinutes?: number }[];
  }) => void;
}) {
  const [name, setName] = useState("");
  const [steps, setSteps] = useState<{ title: string; durationMinutes: number }[]>([]);
  const [stepTitle, setStepTitle] = useState("");
  const [minutes, setMinutes] = useState(10);

  const addStep = () => {
    if (!stepTitle.trim()) return;
    setSteps([...steps, { title: stepTitle.trim(), durationMinutes: Math.max(1, minutes || 10) }]);
    setStepTitle("");
  };

  return (
    <div className="flex flex-col gap-3">
      {name || steps.length > 0 ? null : (
        <div className="flex flex-wrap items-center gap-2">
          <Text variant="body-s" tone="muted">
            Start from:
          </Text>
          {STARTERS.map((s) => (
            <Button
              key={s.name}
              size="sm"
              variant="secondary"
              onClick={() => {
                setName(s.name);
                setSteps(s.steps);
              }}
            >
              {s.name}
            </Button>
          ))}
        </div>
      )}
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Routine name…"
        aria-label="Routine name"
      />
      <div className="flex items-center gap-2">
        <Input
          value={stepTitle}
          onChange={(e) => setStepTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addStep();
          }}
          placeholder="Add a step…"
          aria-label="Step title"
          className="min-w-0 flex-1"
        />
        <Input
          type="number"
          min={1}
          value={minutes || ""}
          onChange={(e) => setMinutes(Number(e.target.value))}
          aria-label="Minutes"
          className="w-20 shrink-0"
        />
        <Text variant="body-s" tone="muted">
          min
        </Text>
        <Button size="sm" variant="ghost" onClick={addStep}>
          <Plus size={13} aria-hidden /> Step
        </Button>
      </div>
      {steps.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {steps.map((s, i) => (
            <li
              key={i}
              className="border-border-subtle flex items-center justify-between rounded border px-2 py-1"
            >
              <Text variant="body-s">
                {i + 1}. {s.title} · {s.durationMinutes} min
              </Text>
              <button
                type="button"
                onClick={() => setSteps(steps.filter((_, j) => j !== i))}
                aria-label={`Remove ${s.title}`}
                className="text-fg-muted hover:text-fg flex size-8 items-center justify-center"
              >
                <X size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Button
        size="sm"
        className="self-start"
        disabled={!name.trim()}
        onClick={() => {
          if (!name.trim()) return;
          onCreate({ name: name.trim(), steps });
          setName("");
          setSteps([]);
        }}
      >
        Create routine
      </Button>
    </div>
  );
}
