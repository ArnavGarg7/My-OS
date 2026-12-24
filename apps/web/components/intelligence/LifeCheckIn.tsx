"use client";

import { useState } from "react";
import { Button, Card, Text, cn } from "@myos/ui";
import { LIFE_AREAS, LIFE_AREA_LABELS, type LifeArea } from "@myos/core/intelligence";

const SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
type Ratings = Partial<Record<LifeArea, number>>;

const ASK: Record<LifeArea, string> = {
  health: "Energy, sleep, how your body feels",
  career: "Studies, work, where it is heading",
  learning: "Picking up new things",
  finance: "Money coming in, going out, put aside",
  relationships: "Family, friends, people you care about",
  growth: "Becoming who you want to be",
  productivity: "Getting done what you planned",
  wellbeing: "Calm, mood, time to rest",
};

/** Rate each part of life from 1 to 10. Areas left untouched are simply not saved. */
export function LifeCheckIn({
  initial,
  onSave,
  onCancel,
  pending,
}: {
  initial?: Ratings;
  onSave: (ratings: Ratings) => void;
  onCancel?: () => void;
  pending: boolean;
}) {
  const [ratings, setRatings] = useState<Ratings>(initial ?? {});
  const rated = Object.keys(ratings).length;

  return (
    <Card padding="lg" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Text asChild variant="heading-m">
          <h2>How is each part going?</h2>
        </Text>
        <Text variant="body-m" tone="muted">
          Go with your first thought. 1 is rough, 10 couldn&rsquo;t be better.
        </Text>
      </div>
      <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
        {LIFE_AREAS.map((area) => {
          const value = ratings[area];
          return (
            <li key={area} className="flex flex-col gap-2">
              <span className="flex flex-col">
                <Text variant="body-m">{LIFE_AREA_LABELS[area]}</Text>
                <Text variant="body-s" tone="subtle">
                  {ASK[area]}
                </Text>
              </span>
              <div
                role="group"
                aria-label={LIFE_AREA_LABELS[area]}
                className="grid grid-cols-10 gap-1"
              >
                {SCALE.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} out of 10`}
                    aria-pressed={value === n}
                    onClick={() => setRatings({ ...ratings, [area]: n })}
                    className={cn(
                      "text-body-s h-10 rounded-md border tabular-nums transition-colors",
                      value === n
                        ? "border-accent bg-accent text-on-accent"
                        : value !== undefined && n < value
                          ? "border-accent/40 bg-accent/20 text-fg"
                          : "border-border text-fg-muted hover:border-accent hover:bg-elevated",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-2">
        <Button onClick={() => onSave(ratings)} disabled={rated === 0 || pending}>
          {rated === 0 || rated === LIFE_AREAS.length
            ? "Save"
            : `Save ${rated} of ${LIFE_AREAS.length}`}
        </Button>
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
