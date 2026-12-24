import type { AutomationDraft } from "./types";

/**
 * The rules every install starts with. Only two: reminders about water, budgets, tomorrow and the inbox
 * already come from Notifications, and a rule for them here would send each one twice.
 */
export const BUILTIN_AUTOMATIONS: AutomationDraft[] = [
  {
    name: "Pause focus when an event starts",
    description: "Your focus timer stops while you are in a calendar event.",
    priority: "high",
    trigger: { kind: "calendar", event: "calendar.meeting_started" },
    conditions: {
      combinator: "and",
      conditions: [{ id: "c1", field: "focusSessionActive", operator: "equals", value: true }],
    },
    actions: [{ id: "a1", kind: "pause_focus", order: 0, params: {} }],
    policy: { policy: "run_always" },
    builtIn: true,
  },
  {
    name: "Resume focus when it ends",
    description: "Picks the timer up again afterwards.",
    priority: "high",
    trigger: { kind: "calendar", event: "calendar.meeting_ended" },
    conditions: {
      combinator: "and",
      conditions: [{ id: "c1", field: "focusSessionActive", operator: "equals", value: true }],
    },
    actions: [{ id: "a1", kind: "resume_focus", order: 0, params: {} }],
    policy: { policy: "run_always" },
    builtIn: true,
  },
];
