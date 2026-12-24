"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Card, Text } from "@myos/ui";
import type { UseLife } from "./use-life";
import { ROUTINE_STARTERS, RoutineBuilder } from "./RoutineBuilder";
import { RoutineTimeline } from "./RoutineTimeline";

/** Routines: the ones you have to run through, then ready-made ones to add, then your own. */
export function RoutinesPanel({ life }: { life: UseLife }) {
  const [building, setBuilding] = useState(false);
  const names = life.routines.map((r) => r.name);
  const starters = ROUTINE_STARTERS.filter((s) => !names.includes(s.name));
  const none = life.routines.length === 0;

  return (
    <div className="flex flex-col gap-8">
      {none ? null : (
        <RoutineTimeline
          routines={life.routines}
          onComplete={life.completeRoutine}
          onDelete={life.deleteRoutine}
        />
      )}

      {starters.length > 0 ? (
        <section className="flex flex-col gap-3">
          <Text asChild variant="heading-s">
            <h2>{none ? "Pick one to start with" : "More to add"}</h2>
          </Text>
          <div className="grid gap-4 md:grid-cols-3">
            {starters.map((s) => (
              <Card key={s.name} padding="lg" className="flex flex-col gap-4">
                <span className="flex items-baseline justify-between gap-2">
                  <Text variant="body-m" className="font-medium">
                    {s.name}
                  </Text>
                  <Text variant="caption" tone="subtle">
                    {s.steps.reduce((n, x) => n + x.durationMinutes, 0)} min
                  </Text>
                </span>
                <ol className="flex flex-1 flex-col gap-2">
                  {s.steps.map((x) => (
                    <li key={x.title} className="flex items-center gap-2.5">
                      <span aria-hidden className="border-border size-4 rounded-full border-2" />
                      <Text variant="body-s" className="flex-1">
                        {x.title}
                      </Text>
                      <Text variant="caption" tone="subtle">
                        {x.durationMinutes} min
                      </Text>
                    </li>
                  ))}
                </ol>
                <Button variant="secondary" onClick={() => life.createRoutine(s)}>
                  <Plus size={15} aria-hidden /> Add
                </Button>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {building ? (
        <Card padding="lg" className="flex max-w-xl flex-col gap-4">
          <Text asChild variant="heading-s">
            <h2>Your own routine</h2>
          </Text>
          <RoutineBuilder
            onCreate={(r) => {
              life.createRoutine(r);
              setBuilding(false);
            }}
          />
        </Card>
      ) : (
        <Button variant="secondary" className="self-start" onClick={() => setBuilding(true)}>
          <Plus size={15} aria-hidden /> Make your own
        </Button>
      )}
    </div>
  );
}
