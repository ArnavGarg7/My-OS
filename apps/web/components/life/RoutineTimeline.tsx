"use client";

import { useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { Button, Card, IconButton, Progress, Text } from "@myos/ui";
import { totalDuration, type Routine } from "@myos/core/life";
import { TickRow } from "@/components/today/OneTap";

/** A routine to work through: tick each step, and the last one marks it done for today. */
function RoutineCard({
  routine,
  done,
  onComplete,
  onDelete,
}: {
  routine: Routine;
  done: boolean;
  onComplete: () => void;
  onDelete: () => void;
}) {
  const [ticked, setTicked] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const steps = routine.steps;
  const count = done ? steps.length : ticked.length;

  const toggle = (id: string) => {
    if (done) return;
    const next = ticked.includes(id) ? ticked.filter((x) => x !== id) : [...ticked, id];
    setTicked(next);
    if (next.length === steps.length) onComplete();
  };

  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <Text variant="heading-s">{routine.name}</Text>
          <Text variant="body-s" tone="muted">
            {done
              ? "Done today"
              : steps.length > 0
                ? `${steps.length} ${steps.length === 1 ? "step" : "steps"} · ${totalDuration(routine)} min`
                : "No steps"}
          </Text>
        </span>
        {confirming ? (
          <Button size="sm" variant="danger" onClick={onDelete}>
            Delete
          </Button>
        ) : (
          <IconButton
            variant="ghost"
            aria-label={`Delete ${routine.name}`}
            onClick={() => setConfirming(true)}
          >
            <Trash2 size={15} aria-hidden />
          </IconButton>
        )}
      </div>
      {steps.length > 0 ? (
        <>
          <Progress value={(count / steps.length) * 100} />
          <ul className="flex flex-col">
            {steps.map((s) => (
              <TickRow
                key={s.id}
                done={done || ticked.includes(s.id)}
                label={s.title}
                onToggle={() => toggle(s.id)}
                trailing={
                  <Text variant="caption" tone="subtle" className="shrink-0 pr-2">
                    {s.durationMinutes} min
                  </Text>
                }
              />
            ))}
          </ul>
        </>
      ) : done ? null : (
        <Button size="sm" variant="secondary" className="self-start" onClick={onComplete}>
          <Check size={14} aria-hidden /> Done
        </Button>
      )}
    </Card>
  );
}

export function RoutineTimeline({
  routines,
  onComplete,
  onDelete,
}: {
  routines: (Routine & { doneToday?: boolean })[];
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      {routines.map((r) => (
        <RoutineCard
          key={r.id}
          routine={r}
          done={r.doneToday === true}
          onComplete={() => onComplete(r.id)}
          onDelete={() => onDelete(r.id)}
        />
      ))}
    </div>
  );
}
