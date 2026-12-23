"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@myos/ui";
import { TASK_PRIORITIES, type TaskLabel, type TaskPriority, type TaskSort } from "@myos/core/task";
import { PRIORITY_LABEL } from "./task-icons";

/**
 * Task filters (Sprint 2.5). Priority · label · sort; status has its own row of chips. These shape the
 * current view; they never mutate tasks.
 */
export function TaskFilters({
  priority,
  onPriority,
  labelId,
  onLabel,
  labels,
  sort,
  onSort,
}: {
  priority: TaskPriority | null;
  onPriority: (p: TaskPriority | null) => void;
  labelId: string | null;
  onLabel: (id: string | null) => void;
  labels: TaskLabel[];
  sort: TaskSort;
  onSort: (s: TaskSort) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={priority ?? "all"}
        onValueChange={(v) => onPriority(v === "all" ? null : (v as TaskPriority))}
      >
        <SelectTrigger className="w-40" aria-label="Filter by priority">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All priorities</SelectItem>
          {TASK_PRIORITIES.map((p) => (
            <SelectItem key={p} value={p}>
              {PRIORITY_LABEL[p]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {labels.length > 0 ? (
        <Select value={labelId ?? "all"} onValueChange={(v) => onLabel(v === "all" ? null : v)}>
          <SelectTrigger className="w-32" aria-label="Filter by label">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All labels</SelectItem>
            {labels.map((l) => (
              <SelectItem key={l.id} value={l.id}>
                {l.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      <Select value={sort} onValueChange={(v) => onSort(v as TaskSort)}>
        <SelectTrigger className="w-40" aria-label="Sort tasks">
          <span className="text-fg-subtle mr-1">Sort:</span>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="priority">Priority</SelectItem>
          <SelectItem value="due">Due date</SelectItem>
          <SelectItem value="created">Created</SelectItem>
          <SelectItem value="title">Title</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
