"use client";

import type { AutomationRule } from "@myos/core/automation";
import { AutomationCard } from "./AutomationCard";

export function AutomationList({
  rules,
  onToggle,
  onDelete,
}: {
  rules: AutomationRule[];
  onToggle: (rule: AutomationRule) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <ul className="divide-border divide-y">
      {rules.map((rule) => (
        <AutomationCard
          key={rule.id}
          rule={rule}
          onToggle={() => onToggle(rule)}
          onDelete={() => onDelete(rule.id)}
        />
      ))}
    </ul>
  );
}
