"use client";

import { useState } from "react";
import { Dumbbell } from "lucide-react";
import { Button, Card, EmptyState, Input, Text } from "@myos/ui";
import { sessionVolume, trainingLoad, type WorkoutSession } from "@myos/core/life";
import { QuickStats } from "@/components/framework";

/**
 * WorkoutPrograms (Sprint 4.2). Log a workout (perceived exertion + notes) and see recent
 * sessions with derived volume, plus this week's training load. Deterministic.
 */
export function WorkoutPrograms({
  workouts,
  onLog,
}: {
  workouts: WorkoutSession[];
  onLog: (input: { perceivedExertion?: number; recoveryNotes?: string }) => void;
}) {
  const [rpe, setRpe] = useState("7");
  const [notes, setNotes] = useState("");
  const load = trainingLoad(workouts, new Date());

  return (
    <div className="flex flex-col gap-3">
      <QuickStats
        items={[
          {
            label: "This week",
            value: load.sessions,
            text: `${load.sessions} ${load.sessions === 1 ? "workout" : "workouts"}`,
          },
          { label: "Weight moved", value: load.weeklyVolume, text: `${load.weeklyVolume} kg` },
        ]}
      />
      <Text variant="body-s" tone="muted" className="block">
        Or just note that you trained, and how hard it felt from 1 to 10.
      </Text>
      <div className="flex items-end gap-2">
        <Input
          value={rpe}
          onChange={(e) => setRpe(e.target.value)}
          placeholder="1–10"
          type="number"
          min={1}
          max={10}
          aria-label="How hard, 1 to 10"
          className="w-20"
        />
        <Input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="What did you do?"
          aria-label="What did you do"
        />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            onLog({
              perceivedExertion: Math.min(10, Math.max(1, Number(rpe) || 7)),
              recoveryNotes: notes.trim(),
            });
            setNotes("");
          }}
        >
          Save
        </Button>
      </div>
      {workouts.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No workouts yet"
          description="Start one above and log sets as you go."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {workouts.slice(0, 8).map((w) => (
            <Card key={w.id} className="flex items-center justify-between gap-2 p-3">
              <Text variant="body-s">
                {w.recoveryNotes || new Date(`${w.date}T12:00:00`).toLocaleDateString()}
              </Text>
              <Text variant="caption" tone="subtle">
                {sessionVolume(w) > 0 ? `${sessionVolume(w)} kg · ` : ""}
                {`effort ${w.perceivedExertion}/10`}
              </Text>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
