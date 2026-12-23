"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@myos/ui";

/**
 * One tick row — the whole row is the button, so it's an easy thumb target. Used by the Today list and
 * the habit checklist: tap to finish, tap again to undo.
 */
export function TickRow({
  done,
  label,
  meta,
  tone = "subtle",
  onToggle,
  trailing,
}: {
  done: boolean;
  label: string;
  meta?: string | null | undefined;
  tone?: "subtle" | "danger" | undefined;
  onToggle: () => void;
  trailing?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={label}
        onClick={onToggle}
        className="hover:bg-overlay focus-visible:ring-ring flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors focus-visible:ring-2"
      >
        <span
          aria-hidden
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
            done ? "border-accent bg-accent text-on-accent" : "border-border-strong",
          )}
        >
          {done ? <Check size={14} strokeWidth={3} /> : null}
        </span>
        <span
          className={cn(
            "text-body-m min-w-0 flex-1 break-words",
            done ? "text-fg-subtle line-through" : "text-fg",
          )}
        >
          {label}
        </span>
        {meta ? (
          <span
            className={cn(
              "text-body-s shrink-0 tabular-nums",
              tone === "danger" && !done ? "text-danger" : "text-fg-muted",
            )}
          >
            {meta}
          </span>
        ) : null}
      </button>
      {trailing}
    </li>
  );
}
