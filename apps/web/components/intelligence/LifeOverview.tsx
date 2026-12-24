"use client";

import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Button, Card, Text, cn } from "@myos/ui";
import {
  LIFE_AREAS,
  LIFE_AREA_LABELS,
  type LifeArea,
  type LifeCheckIn as CheckIn,
  type WheelSlice,
} from "@myos/core/intelligence";
import { PageLoading } from "@/components/framework";
import { LifeCheckIn } from "./LifeCheckIn";

const WheelOfLife = dynamic(() => import("./WheelOfLife").then((m) => m.WheelOfLife), {
  ssr: false,
  loading: () => <PageLoading label="Drawing the wheel…" />,
});

/** Where in the app each part of life gets looked after. */
const NEXT: Record<LifeArea, { label: string; href: string }> = {
  health: { label: "Log how you slept", href: "/health" },
  career: { label: "Set a goal for it", href: "/goals" },
  learning: { label: "Start a course or a book", href: "/knowledge" },
  finance: { label: "Look at your money", href: "/finance" },
  relationships: { label: "Add someone to keep up with", href: "/resources" },
  growth: { label: "Write about it", href: "/journal" },
  productivity: { label: "Plan your day", href: "/planner" },
  wellbeing: { label: "Add a small habit", href: "/habits" },
};

const slicesOf = (ratings: CheckIn["ratings"]): WheelSlice[] =>
  LIFE_AREAS.filter((a) => ratings[a] !== undefined).map((a) => ({
    area: a,
    label: LIFE_AREA_LABELS[a],
    value: ratings[a]! * 10,
  }));

/**
 * The wheel: your own ratings, where they moved, and what to do about the lowest. Rating is what
 * fills this page, so with none it is the only thing on it.
 */
export function LifeOverview({
  checkIns,
  onSave,
  pending,
}: {
  /** Newest first. */
  checkIns: CheckIn[];
  onSave: (ratings: CheckIn["ratings"]) => Promise<unknown>;
  pending: boolean;
}) {
  const [rating, setRating] = useState(false);
  const latest = checkIns[0];
  const previous = checkIns[1];

  if (!latest || rating) {
    return (
      <LifeCheckIn
        {...(latest ? { initial: latest.ratings, onCancel: () => setRating(false) } : {})}
        pending={pending}
        onSave={(ratings) => void onSave(ratings).then(() => setRating(false))}
      />
    );
  }

  const slices = slicesOf(latest.ratings);
  const lowest = [...slices].sort((a, b) => a.value - b.value).slice(0, 2);
  const date = new Date(`${latest.date}T12:00:00`).toLocaleDateString([], {
    day: "numeric",
    month: "long",
  });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Card padding="lg" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <Text variant="body-s" tone="muted">
            How you rated it on {date}
          </Text>
          <Button size="sm" variant="secondary" onClick={() => setRating(true)}>
            Rate again
          </Button>
        </div>
        <WheelOfLife
          slices={slices}
          {...(previous ? { previous: slicesOf(previous.ratings) } : {})}
        />
      </Card>

      <div className="flex flex-col gap-5">
        <Card padding="lg" className="flex flex-col gap-3">
          <Text asChild variant="heading-s">
            <h2>Where a little would help most</h2>
          </Text>
          <ul className="divide-border divide-y">
            {lowest.map((s) => (
              <li key={s.area} className="flex min-h-14 items-center justify-between gap-3 py-2">
                <span className="flex flex-col">
                  <Text variant="body-m">{s.label}</Text>
                  <Text variant="body-s" tone="subtle">
                    You gave it {s.value / 10}
                  </Text>
                </span>
                <Button asChild size="sm" variant="secondary">
                  <Link href={NEXT[s.area].href}>{NEXT[s.area].label}</Link>
                </Button>
              </li>
            ))}
          </ul>
        </Card>
        <Card padding="lg" className="flex flex-col gap-3">
          <Text asChild variant="heading-s">
            <h2>Every area</h2>
          </Text>
          <ul className="flex flex-col gap-3">
            {slices.map((s) => {
              const now = s.value / 10;
              const before = previous?.ratings[s.area];
              const change = before === undefined ? 0 : now - before;
              return (
                <li key={s.area} className="flex flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <Text variant="body-s">{s.label}</Text>
                    <Text variant="body-s" className="tabular-nums">
                      {now}
                      {change !== 0 ? (
                        <span className={cn("pl-1.5", change > 0 ? "text-success" : "text-danger")}>
                          {change > 0 ? `+${change}` : change}
                        </span>
                      ) : null}
                    </Text>
                  </span>
                  <span className="bg-elevated h-1.5 overflow-hidden rounded-full">
                    <span
                      className="bg-accent block h-full rounded-full"
                      style={{ width: `${s.value}%` }}
                    />
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}
