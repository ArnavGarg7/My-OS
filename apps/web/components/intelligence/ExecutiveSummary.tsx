"use client";

import { Badge, Text } from "@myos/ui";
import { QuickStats } from "@/components/framework";
import type { ExecutiveSummary as Summary } from "@myos/core/intelligence";
import { ATTENTION_LABEL, ATTENTION_TONE, SummaryIcon } from "./intelligence-icons";

/**
 * ExecutiveSummary (Sprint 4.4). The structured (never prose) day snapshot. Every value is an
 * owned number arranged by the dashboard — nothing here is generated text.
 */
export function ExecutiveSummary({ summary }: { summary: Summary | undefined }) {
  if (!summary) return null;
  return (
    <div className="border-border-subtle flex flex-col gap-3 rounded-md border p-4">
      <span className="inline-flex items-center gap-2">
        <SummaryIcon size={16} aria-hidden className="text-fg-subtle" />
        <Text variant="heading-s">Today&apos;s snapshot</Text>
        <Badge size="sm" variant={ATTENTION_TONE[summary.overallLevel]}>
          {ATTENTION_LABEL[summary.overallLevel]}
        </Badge>
      </span>

      <QuickStats
        items={[
          { label: "Overall", value: summary.overall },
          { label: "Health", value: summary.healthScore ?? 0 },
          {
            label: "Habits",
            value: summary.habitConsistency ?? 0,
            text: `${summary.habitConsistency ?? 0}%`,
          },
          { label: "Courses", value: summary.learning.coursesActive },
          { label: "Cards to review", value: summary.learning.flashcardsDue },
          { label: "Goals on track", value: summary.goals.onTrack },
          { label: "Goals slipping", value: summary.goals.slipping },
          { label: "Renewals coming up", value: summary.resources.upcomingRenewals },
        ]}
      />

      {summary.topAttention ? (
        <Text variant="caption" tone="subtle">
          Needs attention: {summary.topAttention}
        </Text>
      ) : (
        <Text variant="caption" tone="subtle">
          Nothing urgent — a clear day.
        </Text>
      )}
    </div>
  );
}
