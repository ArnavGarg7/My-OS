"use client";

import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { Button, EmptyState } from "@myos/ui";
import { PLANNER_BLOCK_TYPES, type PlannerBlockType } from "@myos/core/planner";
import { PageContainer, PageContent, PageLoading } from "@/components/framework";
import { useShellStore } from "@/lib/shell/store";
import { usePlanner } from "./use-planner";
import { PlannerToolbar } from "./PlannerToolbar";
import { PlannerFilters } from "./PlannerFilters";
import { PlannerTimeline } from "./PlannerTimeline";
import { PlannerSidebar } from "./PlannerSidebar";

/**
 * Planner page (Sprint 2.6). Toolbar + editorial vertical timeline with a
 * utilization sidebar. Selecting a block opens it in the shared context panel.
 */
export function PlannerPage() {
  const planner = usePlanner();
  const openContextPanel = useShellStore((s) => s.setContextPanelOpen);
  const [hidden, setHidden] = useState<Set<PlannerBlockType>>(new Set());

  const visible =
    hidden.size === 0 ? null : new Set(PLANNER_BLOCK_TYPES.filter((t) => !hidden.has(t)));

  const toggleType = (type: PlannerBlockType) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });

  const select = (id: string) => {
    planner.select(id);
    openContextPanel(true);
  };

  if (planner.isLoading) return <PageLoading label="Loading your plan…" />;

  return (
    <PageContainer width="full" className="p-0" aurora>
      <PageContent stagger className="gap-0 p-0">
        {planner.blocks.length > 0 ? (
          <>
            <PlannerToolbar planner={planner} />
            <div className="border-border flex items-center justify-between gap-2 border-b px-4 py-2">
              <PlannerFilters visible={visible} onToggle={toggleType} />
            </div>
          </>
        ) : null}
        <div className="flex min-h-0 flex-1">
          <div className="min-w-0 flex-1 overflow-y-auto">
            {planner.blocks.length > 0 ? (
              <PlannerTimeline
                blocks={planner.blocks}
                selectedId={planner.selectedId}
                visibleTypes={visible}
                onSelect={select}
              />
            ) : (
              <EmptyState
                icon={CalendarClock}
                title="Plan your day"
                description="Puts your open tasks into the free time around your events. You can move or lock anything afterwards."
                action={
                  <Button onClick={planner.generate} loading={planner.pending}>
                    Plan my day
                  </Button>
                }
              />
            )}
          </div>
          <aside className="border-border hidden w-64 shrink-0 overflow-y-auto border-l lg:block">
            <PlannerSidebar planner={planner} />
          </aside>
        </div>
      </PageContent>
    </PageContainer>
  );
}
