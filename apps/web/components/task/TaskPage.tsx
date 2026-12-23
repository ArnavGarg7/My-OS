"use client";

import { useMemo } from "react";
import { PageContainer, PageContent, PageLoading } from "@/components/framework";
import { selectByStatus, selectOpen, type Task } from "@myos/core/task";
import { useShellStore } from "@/lib/shell/store";
import { useFocusLauncher } from "@/lib/focus/use-focus-launcher";
import { useTask } from "./use-task";
import { TaskSearch } from "./TaskSearch";
import { TaskFilters } from "./TaskFilters";
import { TaskQuickCreate } from "./TaskQuickCreate";
import { TaskSidebar } from "./TaskSidebar";
import { TaskList } from "./TaskList";

const SEARCH_FROM = 5;

/**
 * Tasks page (Sprint 2.5). Toolbar (search · quick-create · facets · filters)
 * over an editorial list. Selecting a row opens it in the shared context panel.
 */
export function TaskPage() {
  const t = useTask();
  const openContextPanel = useShellStore((s) => s.setContextPanelOpen);
  const focusLauncher = useFocusLauncher();
  const now = useMemo(() => new Date(), []);

  const sidebarCounts = useMemo(
    () => ({
      open: selectOpen(t.tasks).length,
      inProgress: selectByStatus(t.tasks, "in_progress").length,
      blocked: selectByStatus(t.tasks, "blocked").length,
      completed: selectByStatus(t.tasks, "completed").length,
    }),
    [t.tasks],
  );

  const select = (id: string) => {
    t.select(id);
    openContextPanel(true);
  };

  const toggle = (task: Task) => {
    if (task.status === "completed") t.update({ id: task.id, status: "not_started" });
    else t.complete(task.id);
  };

  if (t.isLoading) return <PageLoading label="Loading your tasks…" />;

  return (
    <PageContainer width="full" className="p-0" aurora>
      <PageContent stagger className="gap-0 p-0">
        <div className="border-border flex flex-col gap-3 border-b p-4">
          <TaskQuickCreate onCreate={(title) => t.create({ title })} pending={t.pending} />
          {t.tasks.length > 0 ? (
            <TaskSidebar active={t.status} counts={sidebarCounts} onSelect={t.setStatus} />
          ) : null}
          {/* Search and filters only earn their space once there is a list to dig through. */}
          {t.tasks.length > SEARCH_FROM ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-48 flex-1">
                <TaskSearch value={t.text} onChange={t.setText} />
              </div>
              <TaskFilters
                priority={t.priority}
                onPriority={t.setPriority}
                labelId={t.labelId}
                onLabel={t.setLabelId}
                labels={t.labels}
                sort={t.sort}
                onSort={t.setSort}
              />
            </div>
          ) : null}
        </div>
        <TaskList
          tasks={t.view}
          selectedId={t.selectedId}
          now={now}
          onSelect={select}
          onToggle={toggle}
          onFocus={(task) =>
            focusLauncher.startFocusOnTask(task.id, {
              ...(task.projectId ? { projectId: task.projectId } : {}),
              ...(task.estimatedMinutes ? { plannedMinutes: task.estimatedMinutes } : {}),
            })
          }
          emptyLabel={t.text.trim() ? "No tasks match your search." : undefined}
        />
      </PageContent>
    </PageContainer>
  );
}
