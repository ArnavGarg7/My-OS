"use client";

import { Badge, Text } from "@myos/ui";
import type { AutomationRule, ExecutionRecord } from "@myos/core/automation";

const when = (iso: string) =>
  new Date(iso).toLocaleString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/** What the rules did lately. Times when a rule had nothing to do are left out. */
export function AutomationHistory({
  records,
  rules,
}: {
  records: ExecutionRecord[];
  rules: AutomationRule[];
}) {
  const names = new Map(rules.map((r) => [r.id, r.name]));
  const shown = records
    .filter((r) => (r.outcome === "completed" || r.outcome === "failed") && names.has(r.ruleId))
    .slice(0, 8);
  if (shown.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <Text asChild variant="heading-s">
        <h2>Ran lately</h2>
      </Text>
      <ul className="divide-border divide-y">
        {shown.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
            <Text variant="body-s" className="min-w-0 truncate">
              {names.get(r.ruleId)}
            </Text>
            <span className="flex shrink-0 items-center gap-2">
              {r.outcome === "failed" ? (
                <Badge size="sm" variant="danger">
                  Didn&rsquo;t work
                </Badge>
              ) : null}
              <Text variant="caption" tone="subtle">
                {when(r.triggeredAt)}
              </Text>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
