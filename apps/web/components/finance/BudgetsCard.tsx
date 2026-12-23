"use client";

import { Text } from "@myos/ui";
import type { BudgetStatus } from "@myos/core/finance";
import { BudgetProgress } from "./BudgetProgress";

/** BudgetsCard (Sprint 2.11). Lists each active budget's progress. */
export function BudgetsCard({ budgets }: { budgets: BudgetStatus[] }) {
  if (budgets.length === 0) {
    return (
      <Text variant="body-s" tone="subtle">
        Set a monthly limit for something, like eating out, and see how much is left.
      </Text>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {budgets.map((status) => (
        <BudgetProgress key={status.budget.id} status={status} />
      ))}
    </div>
  );
}
