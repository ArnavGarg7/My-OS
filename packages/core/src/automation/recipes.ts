import type { ActionKind, TriggerKind } from "./constants";
import type { AutomationDraft, AutomationRule } from "./types";

/**
 * What a person can build a rule from. Everything listed here really happens: each trigger is fired by
 * the server (a minute clock, the calendar, or the action itself) and each action does something. The
 * engine knows more kinds than this; offering one that nothing fires would be a switch wired to nothing.
 */
export interface RecipeTrigger {
  key: string;
  label: string;
  kind: TriggerKind;
  /** The event name, or null when it depends on a time the person picks. */
  event: string | null;
}

export const RECIPE_TRIGGERS: RecipeTrigger[] = [
  { key: "time", label: "Every day at", kind: "time", event: null },
  {
    key: "event-start",
    label: "A calendar event starts",
    kind: "calendar",
    event: "calendar.meeting_started",
  },
  {
    key: "event-end",
    label: "A calendar event ends",
    kind: "calendar",
    event: "calendar.meeting_ended",
  },
  { key: "task-done", label: "I finish a task", kind: "task", event: "task.completed" },
  { key: "focus-done", label: "I finish a focus session", kind: "focus", event: "focus.completed" },
  { key: "plan-ready", label: "I plan my day", kind: "planner", event: "planner.generated" },
];

export interface RecipeAction {
  key: string;
  label: string;
  kind: ActionKind;
  /** Needs a line of text from the person (what to be reminded of, the task to add). */
  text: string | null;
  /** Trigger kinds it can't follow, because it would set itself off again. */
  notAfter?: TriggerKind[];
}

export const RECIPE_ACTIONS: RecipeAction[] = [
  {
    key: "remind",
    label: "Remind me to",
    kind: "generate_notification",
    text: "write in my journal",
  },
  { key: "task", label: "Add a task", kind: "create_task", text: "Water the plants" },
  {
    key: "plan",
    label: "Plan my day",
    kind: "generate_planner",
    text: null,
    notAfter: ["planner"],
  },
  {
    key: "focus",
    label: "Start a focus session",
    kind: "start_focus",
    text: null,
    notAfter: ["focus"],
  },
  { key: "pause", label: "Pause focus", kind: "pause_focus", text: null, notAfter: ["focus"] },
  { key: "resume", label: "Resume focus", kind: "resume_focus", text: null, notAfter: ["focus"] },
];

const DAILY = /^daily (\d{2}:\d{2})$/;
export const dailyEvent = (time: string) => `daily ${time}`;
/** The HH:MM of a daily rule, or null for any other trigger. */
export const dailyTime = (event: string): string | null => DAILY.exec(event)?.[1] ?? null;

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Every day at 07:00" / "When I finish a task". */
export function describeTrigger(trigger: { kind: TriggerKind; event: string }): string {
  const time = dailyTime(trigger.event);
  if (time) return `Every day at ${time}`;
  const known = RECIPE_TRIGGERS.find((t) => t.event === trigger.event);
  if (known) {
    return `When ${known.label.startsWith("I ") ? known.label : lowerFirst(known.label)}`;
  }
  const name = (trigger.event || trigger.kind).split(".").pop() ?? trigger.kind;
  return `On ${name.replace(/_/g, " ")}`;
}

export function describeAction(action: {
  kind: ActionKind;
  params: Record<string, unknown>;
}): string {
  const title = typeof action.params.title === "string" ? action.params.title : "";
  if (action.kind === "generate_notification" || action.kind === "create_reminder") {
    return title ? `remind me: ${title}` : "send me a reminder";
  }
  if (action.kind === "create_task") return title ? `add the task “${title}”` : "add a task";
  const known = RECIPE_ACTIONS.find((a) => a.kind === action.kind);
  return known ? lowerFirst(known.label) : action.kind.replace(/_/g, " ");
}

/** The whole rule as one sentence. */
export function describeRule(rule: Pick<AutomationRule, "trigger" | "actions">): string {
  return `${describeTrigger(rule.trigger)}, ${rule.actions.map(describeAction).join(", then ")}`;
}

export function recipeDraft(input: {
  trigger: string;
  time?: string;
  action: string;
  text?: string;
}): AutomationDraft | null {
  const trigger = RECIPE_TRIGGERS.find((t) => t.key === input.trigger);
  const action = RECIPE_ACTIONS.find((a) => a.key === input.action);
  if (!trigger || !action || action.notAfter?.includes(trigger.kind)) return null;
  const event = trigger.event ?? (input.time ? dailyEvent(input.time) : null);
  const text = input.text?.trim() ?? "";
  if (!event || (action.text !== null && !text)) return null;
  const actions: AutomationDraft["actions"] = [
    { id: "a1", kind: action.kind, order: 0, params: text ? { title: upperFirst(text) } : {} },
  ];
  const rule = { trigger: { kind: trigger.kind, event }, actions };
  return {
    ...rule,
    name: describeRule(rule as Pick<AutomationRule, "trigger" | "actions">).slice(0, 200),
    policy: { policy: "run_always" },
  };
}

/** One-tap rules for someone who hasn't made any. */
export const RECIPE_SUGGESTIONS: { title: string; draft: AutomationDraft }[] = [
  { title: "Plan my day every morning", trigger: "time", time: "07:00", action: "plan" },
  {
    title: "Remind me to journal at night",
    trigger: "time",
    time: "21:30",
    action: "remind",
    text: "Write in your journal",
  },
  {
    title: "Remind me to log what I spent",
    trigger: "time",
    time: "21:00",
    action: "remind",
    text: "Log today's spending",
  },
  {
    title: "Remind me to stretch after focusing",
    trigger: "focus-done",
    action: "remind",
    text: "Stand up and stretch",
  },
].map(({ title, ...recipe }) => ({ title, draft: recipeDraft(recipe)! }));
