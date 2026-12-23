"use client";

import { ArrowLeft } from "lucide-react";
import { Button, Card, PageHeader, Text } from "@myos/ui";
import { GOAL_TYPES } from "@myos/core/goal";
import { PageContainer, PageLoading, QuickStats } from "@/components/framework";
import { useShellStore } from "@/lib/shell/store";
import { GOAL_TYPE_ICON, GOAL_TYPE_LABEL } from "./goal-icons";
import { useGoal } from "./use-goal";
import { GoalDashboard } from "./GoalDashboard";
import { GoalViewer } from "./GoalViewer";
import { GoalCreatorDialog } from "./GoalCreatorDialog";
import { GoalSearch } from "./GoalSearch";
import { HabitTracker } from "./HabitTracker";

/** Below this many goals a search box is only clutter. */
const SEARCH_FROM = 5;

/** Goals — start from an idea when empty; otherwise your goals with their progress. */
export function GoalPage() {
  const goal = useGoal();
  const openContextPanel = useShellStore((s) => s.setContextPanelOpen);

  if (goal.isLoading) return <PageLoading label="Opening your goals…" />;

  const select = (id: string) => {
    goal.select(id);
    openContextPanel(true);
  };

  const p = goal.portfolio;
  const empty = goal.goals.length === 0;
  const linkedHabits = goal.habits.filter((h) => h.active);

  if (goal.selected) {
    return (
      <PageContainer aurora>
        <Button size="sm" variant="ghost" className="self-start" onClick={() => goal.select(null)}>
          <ArrowLeft size={14} aria-hidden />
          All goals
        </Button>
        <GoalViewer goal={goal.selected} controller={goal} />
      </PageContainer>
    );
  }

  return (
    <PageContainer aurora>
      <PageHeader
        title="Goals"
        description="What you want to achieve, and how far along you are."
        actions={empty ? undefined : <GoalCreatorDialog onCreate={goal.create} />}
      />

      {empty ? (
        <GoalCreatorDialog
          onCreate={goal.create}
          renderTrigger={(open) => (
            <Card padding="lg" className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <Text variant="heading-s">What would you like to work on?</Text>
                <Text variant="body-m" tone="muted">
                  Pick an area for ideas, or write your own.
                </Text>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {GOAL_TYPES.map((t) => {
                  const Icon = GOAL_TYPE_ICON[t];
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => open(t)}
                      className="border-border hover:border-accent hover:bg-elevated flex min-h-14 items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors"
                    >
                      <Icon size={18} aria-hidden className="text-accent shrink-0" />
                      <Text variant="body-m">{GOAL_TYPE_LABEL[t]}</Text>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}
        />
      ) : (
        <>
          {p ? (
            <QuickStats
              items={[
                { label: "Active", value: p.activeCount },
                { label: "Overall", value: p.overallProgress, text: `${p.overallProgress}%` },
                { label: "Behind", value: p.behindCount },
                { label: "Best streak", value: p.habitStreak, text: `${p.habitStreak}d` },
              ]}
            />
          ) : null}
          {goal.goals.length > SEARCH_FROM ? (
            <GoalSearch value={goal.query} onChange={goal.setQuery} />
          ) : null}
          {goal.query.trim() && goal.view.length === 0 ? (
            <Text variant="body-m" tone="muted">
              No goals match “{goal.query}”.
            </Text>
          ) : (
            <GoalDashboard goals={goal.view} selectedId={goal.selectedId} onSelect={select} />
          )}
          {linkedHabits.length > 0 ? (
            <section className="flex flex-col gap-2">
              <Text asChild variant="heading-s">
                <h2>Habits for your goals</h2>
              </Text>
              <HabitTracker habits={goal.habits} onComplete={goal.completeHabit} />
            </section>
          ) : null}
        </>
      )}
    </PageContainer>
  );
}
