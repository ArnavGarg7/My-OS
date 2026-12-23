"use client";

import { Text } from "@myos/ui";
import type { DayReview as Review } from "@myos/core/tomorrow";
import { QuickStats } from "@/components/framework";
import { minutesLabel } from "./tomorrow-icons";

/** DayReview (Sprint 3.1). Step 1 — a deterministic summary of today's execution. */
export function DayReview({ review }: { review: Review }) {
  return (
    <div className="flex flex-col gap-4">
      <Text variant="body-m">{review.headline}</Text>
      <QuickStats
        items={[
          { label: "Tasks done", value: review.tasksCompleted },
          {
            label: "Focus time",
            value: review.deepWorkMinutes,
            text: minutesLabel(review.deepWorkMinutes),
          },
          { label: "Goal progress", value: review.goalProgress, text: `${review.goalProgress}%` },
          {
            label: "Readiness",
            value: review.healthReadiness ?? 0,
            text: `${review.healthReadiness}%`,
          },
          { label: "Journal", value: review.journalCompleted ? 1 : 0, text: "Done" },
        ]}
      />
    </div>
  );
}
