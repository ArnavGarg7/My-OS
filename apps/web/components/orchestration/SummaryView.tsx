"use client";

import { Badge, Text } from "@myos/ui";
import { QuickStats } from "@/components/framework";
import type { OrchestrationSummary } from "@myos/core/orchestration";

/**
 * SummaryView (Sprint 3.5). The compact system-health panel: is the OS orchestrating
 * cleanly right now, how many runs today, and any failures/recoveries. Derived only.
 */
export function SummaryView({ summary }: { summary: OrchestrationSummary }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Text variant="heading-s">Status</Text>
        <Badge size="sm" variant={summary.systemReady ? "success" : "warning"}>
          {summary.systemReady ? "All working" : "Something needs a look"}
        </Badge>
      </div>
      <QuickStats
        items={[
          { label: "Runs today", value: summary.runsToday },
          { label: "Failed", value: summary.failuresToday },
          { label: "Fixed by itself", value: summary.recoveriesToday },
        ]}
      />
    </div>
  );
}
