"use client";

import { useState } from "react";
import { Card, PageHeader, Text, cn } from "@myos/ui";
import { PageContainer, PageLoading } from "@/components/framework";
import { trpc } from "@/lib/trpc/client";
import { sessionMinutes } from "./format";
import { useFocus } from "./use-focus";
import { FocusWorkspace } from "./FocusWorkspace";
import { PomodoroCard } from "./PomodoroCard";
import { FocusOverlay } from "./FocusOverlay";
import { SessionSummary } from "./SessionSummary";
import { FocusHistory } from "./FocusHistory";

type Mode = "single" | "breaks";
const MODES: { key: Mode; label: string }[] = [
  { key: "single", label: "One session" },
  { key: "breaks", label: "With breaks" },
];

/** Focus: one timer. Either a single session of any length, or rounds of 25 minutes with breaks. */
export function FocusPage() {
  const focus = useFocus();
  const [mode, setMode] = useState<Mode>("single");
  // Metrics live in their own query so the per-second timer tick doesn't refetch them.
  const metrics = trpc.focus.metrics.useQuery(undefined, { refetchInterval: 120_000 }).data ?? null;

  if (focus.isLoading) return <PageLoading label="Opening Focus…" />;
  if (focus.fullscreen) return <FocusOverlay focus={focus} />;

  const running = focus.active !== null && focus.active.status !== "idle";
  const finished = focus.history.some((s) => sessionMinutes(s) > 0);

  return (
    <PageContainer aurora>
      <PageHeader title="Focus" description="Pick a length, press start and work on one thing." />
      <div
        className={cn(
          "grid items-start gap-6 pb-8",
          finished ? "lg:grid-cols-[3fr_2fr]" : "mx-auto w-full max-w-xl",
        )}
      >
        <Card padding="lg" className="flex flex-col gap-6">
          {running ? null : (
            <div
              className="bg-elevated mx-auto flex rounded-full p-1"
              role="group"
              aria-label="Kind of timer"
            >
              {MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={mode === m.key}
                  onClick={() => setMode(m.key)}
                  className={cn(
                    "text-body-s min-h-9 rounded-full px-4",
                    mode === m.key ? "bg-surface text-fg" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
          {/* Hidden, not removed: rounds count on while the other timer is being looked at. */}
          <div className={mode === "breaks" ? undefined : "hidden"}>
            <PomodoroCard focus={focus} />
          </div>
          {mode === "single" ? <FocusWorkspace focus={focus} /> : null}
        </Card>
        {finished ? (
          <div className="flex flex-col gap-6">
            <SessionSummary metrics={metrics} sessions={focus.history} />
            <section className="flex flex-col gap-1">
              <Text asChild variant="heading-s">
                <h2>Recent</h2>
              </Text>
              <FocusHistory sessions={focus.history} />
            </section>
          </div>
        ) : null}
      </div>
    </PageContainer>
  );
}
