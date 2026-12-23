"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton, Input, Text } from "@myos/ui";
import type { Goal, Objective } from "@myos/core/goal";
import { TickRow } from "@/components/today/OneTap";
import { ObjectiveCard } from "./ObjectiveCard";

/** A step is an objective with a single yes/no result; anything else keeps its fuller card. */
const stepResult = (o: Objective) =>
  o.keyResults.length === 1 && o.keyResults[0]?.metricType === "boolean" ? o.keyResults[0] : null;

/** The steps towards a goal: add them, tick them off, and the goal's progress follows. */
export function GoalSteps({
  goal,
  onAdd,
  onTick,
  onRemove,
  onUpdateKeyResult,
}: {
  goal: Goal;
  onAdd: (title: string) => void;
  onTick: (keyResultId: string, done: boolean) => void;
  onRemove: (objectiveId: string) => void;
  onUpdateKeyResult?: (id: string, currentValue: number) => void;
}) {
  const [title, setTitle] = useState("");

  return (
    <div className="flex flex-col gap-3">
      {goal.objectives.length === 0 ? (
        <Text variant="body-m" tone="muted">
          What&apos;s the first thing to do? Break the goal into steps and tick them off.
        </Text>
      ) : (
        <ul className="flex flex-col gap-1">
          {goal.objectives.map((o) => {
            const result = stepResult(o);
            if (!result) {
              return (
                <li key={o.id}>
                  <ObjectiveCard
                    objective={o}
                    {...(onUpdateKeyResult ? { onUpdateKeyResult } : {})}
                  />
                </li>
              );
            }
            const done = result.currentValue >= 1;
            return (
              <TickRow
                key={o.id}
                done={done}
                label={o.title}
                onToggle={() => onTick(result.id, !done)}
                trailing={
                  <IconButton
                    variant="ghost"
                    aria-label={`Remove ${o.title}`}
                    onClick={() => onRemove(o.id)}
                    className="size-11 shrink-0"
                  >
                    <Trash2 size={15} aria-hidden />
                  </IconButton>
                }
              />
            );
          })}
        </ul>
      )}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onAdd(title.trim());
          setTitle("");
        }}
      >
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a step…"
          aria-label="New step"
          className="min-w-0 flex-1"
          maxLength={200}
        />
        <Button type="submit" size="sm" disabled={!title.trim()}>
          <Plus size={14} aria-hidden />
          Add
        </Button>
      </form>
    </div>
  );
}
