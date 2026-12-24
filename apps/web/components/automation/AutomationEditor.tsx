"use client";

import { useState } from "react";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Text,
} from "@myos/ui";
import {
  RECIPE_ACTIONS,
  RECIPE_TRIGGERS,
  recipeDraft,
  type AutomationDraft,
} from "@myos/core/automation";

/** "22:00".."07:00" wraps past midnight. */
function within(time: string, quiet: { start: string; end: string }): boolean {
  return quiet.start <= quiet.end
    ? time >= quiet.start && time < quiet.end
    : time >= quiet.start || time < quiet.end;
}

/** Make a rule by filling in one sentence: when something happens, do something. */
export function AutomationEditor({
  onCreate,
  pending,
  quietHours = null,
}: {
  onCreate: (draft: AutomationDraft) => void;
  pending: boolean;
  /** Set when quiet hours are on, to warn that a reminder at that time waits until they end. */
  quietHours?: { start: string; end: string } | null;
}) {
  const [triggerKey, setTriggerKey] = useState("time");
  const [time, setTime] = useState("20:00");
  const [actionKey, setActionKey] = useState("remind");
  const [text, setText] = useState("");

  const trigger = RECIPE_TRIGGERS.find((t) => t.key === triggerKey)!;
  const actions = RECIPE_ACTIONS.filter((a) => !a.notAfter?.includes(trigger.kind));
  const action = actions.find((a) => a.key === actionKey) ?? actions[0]!;
  const draft = recipeDraft({ trigger: trigger.key, time, action: action.key, text });
  const held =
    trigger.key === "time" && action.key === "remind" && quietHours && within(time, quietHours);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft) return;
        onCreate(draft);
        setText("");
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Text variant="body-s" tone="muted">
          When
        </Text>
        <div className="flex gap-2">
          <Select value={triggerKey} onValueChange={setTriggerKey}>
            <SelectTrigger aria-label="When" className="min-w-0 flex-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RECIPE_TRIGGERS.map((t) => (
                <SelectItem key={t.key} value={t.key}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {trigger.key === "time" ? (
            <Input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-label="Time"
              className="w-32 shrink-0"
            />
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Text variant="body-s" tone="muted">
          Do this
        </Text>
        <Select value={action.key} onValueChange={setActionKey}>
          <SelectTrigger aria-label="Do this">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {actions.map((a) => (
              <SelectItem key={a.key} value={a.key}>
                {a.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {action.text !== null ? (
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={action.text}
            aria-label={action.label}
            maxLength={120}
          />
        ) : null}
      </div>

      {held ? (
        <Text variant="body-s" className="text-warning">
          That is inside your quiet hours, so the reminder waits until {quietHours.end}.
        </Text>
      ) : null}

      <Button type="submit" disabled={pending || !draft}>
        Add automation
      </Button>
    </form>
  );
}
