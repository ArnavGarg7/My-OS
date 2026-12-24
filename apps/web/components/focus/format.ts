import type { FocusSession } from "@myos/core/focus";

/** Focus time formatters (Sprint 3.2). Pure display helpers. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

/** Minutes actually spent in a finished session, pauses left out. */
export function sessionMinutes(s: FocusSession): number {
  if (!s.startedAt || !s.endedAt) return 0;
  const span = Date.parse(s.endedAt) - Date.parse(s.startedAt) - s.pausedDurationMs;
  return Math.max(0, Math.floor(span / 60_000));
}
