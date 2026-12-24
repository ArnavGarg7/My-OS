"use client";

import { useState } from "react";
import { Minus, Play, Plus } from "lucide-react";
import {
  Button,
  IconButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Text,
} from "@myos/ui";
import { SESSION_TYPES, type SessionType } from "@myos/core/focus";
import { SESSION_TYPE_ICON, SESSION_TYPE_LABEL } from "./focus-icons";

/**
 * StartPanel (Sprint 3.2; task-anchoring added in Stage 2). The idle state — pick
 * what you're working on, a session mode and a length, then begin. Anchoring a
 * session to a real task is the EXECUTE seam: the task moves to in_progress and
 * the focused time is credited back to it on completion. Presentational — the
 * open-task list is fetched by the workspace and passed in.
 * Meeting/break/recovery are excluded here (they are not user-started focus work).
 */
const STARTABLE = SESSION_TYPES.filter(
  (t) => t !== "meeting" && t !== "break" && t !== "recovery",
) as SessionType[];
const DURATIONS = [25, 50, 90];
const NO_TASK = "__none__";

export interface StartPanelTask {
  id: string;
  title: string;
}

export interface StartFocusInput {
  type: SessionType;
  minutes: number;
  taskId?: string;
}

export function StartPanel({
  onStart,
  pending,
  tasks = [],
  defaultMinutes = 50,
}: {
  onStart: (input: StartFocusInput) => void;
  pending: boolean;
  /** The person's usual session length, from Settings. */
  defaultMinutes?: number;
  /** Open tasks to anchor the session to (already ordered by priority). */
  tasks?: StartPanelTask[];
}) {
  const [type, setType] = useState<SessionType>("deep_work");
  const [minutes, setMinutes] = useState(defaultMinutes);
  const durations = [...new Set([...DURATIONS, defaultMinutes])].sort((a, b) => a - b);
  const [taskId, setTaskId] = useState<string>(NO_TASK);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6 text-center">
      <div className="flex items-center gap-4">
        <IconButton
          variant="secondary"
          aria-label="5 minutes less"
          disabled={minutes <= 5}
          onClick={() => setMinutes(Math.max(5, minutes - 5))}
          className="size-11 rounded-full"
        >
          <Minus size={18} aria-hidden />
        </IconButton>
        <span className="flex w-36 flex-col" aria-live="polite">
          <Text variant="display-l" className="tabular-nums">
            {minutes}
          </Text>
          <Text variant="body-s" tone="muted">
            minutes
          </Text>
        </span>
        <IconButton
          variant="secondary"
          aria-label="5 minutes more"
          disabled={minutes >= 180}
          onClick={() => setMinutes(Math.min(180, minutes + 5))}
          className="size-11 rounded-full"
        >
          <Plus size={18} aria-hidden />
        </IconButton>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {durations.map((d) => (
          <Button
            key={d}
            size="sm"
            variant={minutes === d ? "subtle" : "ghost"}
            aria-pressed={minutes === d}
            onClick={() => setMinutes(d)}
          >
            {d}m
          </Button>
        ))}
      </div>

      {tasks.length > 0 ? (
        <Select value={taskId} onValueChange={setTaskId}>
          <SelectTrigger aria-label="Focus on a task" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_TASK}>No particular task</SelectItem>
            {tasks.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      <Button
        size="lg"
        className="w-full"
        onClick={() => onStart({ type, minutes, ...(taskId !== NO_TASK ? { taskId } : {}) })}
        disabled={pending}
      >
        <Play size={16} aria-hidden /> Start
      </Button>

      <details className="w-full">
        <summary className="text-fg-muted hover:text-fg text-body-s cursor-pointer">
          Type: {SESSION_TYPE_LABEL[type]}
        </summary>
        <div className="flex flex-wrap justify-center gap-2 pt-3">
          {STARTABLE.map((t) => {
            const Icon = SESSION_TYPE_ICON[t];
            return (
              <Button
                key={t}
                size="sm"
                variant={type === t ? "secondary" : "ghost"}
                aria-pressed={type === t}
                onClick={() => setType(t)}
              >
                <Icon size={13} aria-hidden /> {SESSION_TYPE_LABEL[t]}
              </Button>
            );
          })}
        </div>
      </details>
    </div>
  );
}
