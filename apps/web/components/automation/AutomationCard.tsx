"use client";

import { Trash2 } from "lucide-react";
import { IconButton, Switch, Text } from "@myos/ui";
import { describeRule, type AutomationRule } from "@myos/core/automation";
import { TRIGGER_ICON } from "./automation-icons";

/** One rule: what it does in a sentence, and a switch. Rules the person made can also be deleted. */
export function AutomationCard({
  rule,
  onToggle,
  onDelete,
}: {
  rule: AutomationRule;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const Icon = TRIGGER_ICON[rule.trigger.kind];
  const on = rule.status === "enabled";
  const sentence = describeRule(rule);
  const title = rule.name || sentence;
  return (
    <li className="flex min-h-16 items-center gap-3 py-3">
      <span className="bg-elevated text-fg-muted flex size-9 shrink-0 items-center justify-center rounded-full">
        <Icon size={16} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <Text variant="body-m" tone={on ? "default" : "muted"}>
          {title}
        </Text>
        {rule.description || sentence !== title ? (
          <Text variant="body-s" tone="subtle">
            {rule.description || sentence}
          </Text>
        ) : null}
      </span>
      {rule.builtIn ? null : (
        <IconButton variant="ghost" aria-label={`Delete ${title}`} onClick={onDelete}>
          <Trash2 size={15} aria-hidden />
        </IconButton>
      )}
      <Switch checked={on} onCheckedChange={onToggle} aria-label={title} />
    </li>
  );
}
