"use client";

import { Badge, Text } from "@myos/ui";
import type { FocusSession } from "@myos/core/focus";
import { SESSION_TYPE_LABEL, STATUS_LABEL } from "./focus-icons";
import { formatMinutes, sessionMinutes } from "./format";

/** Recent sessions: what kind, when and how long. Nothing at all until there is one. */
export function FocusHistory({ sessions }: { sessions: FocusSession[] }) {
  const finished = sessions.filter((s) => s.endedAt !== null && sessionMinutes(s) > 0).slice(0, 8);
  if (finished.length === 0) return null;
  return (
    <ul className="divide-border flex flex-col divide-y">
      {finished.map((s) => (
        <li key={s.id} className="flex items-center justify-between gap-2 py-2">
          <div className="flex flex-col">
            <Text variant="body-s">{SESSION_TYPE_LABEL[s.type]}</Text>
            <Text variant="caption" tone="subtle">
              {new Date(s.endedAt!).toLocaleDateString([], {
                weekday: "short",
                hour: "numeric",
                minute: "2-digit",
              })}{" "}
              · {formatMinutes(sessionMinutes(s))}
              {s.interruptions.length > 0 ? ` · ${s.interruptions.length} interruptions` : ""}
            </Text>
          </div>
          <Badge size="sm" variant={s.completed ? "success" : "neutral"}>
            {STATUS_LABEL[s.status]}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
