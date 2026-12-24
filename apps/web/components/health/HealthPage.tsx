"use client";

import { localDateISO } from "@myos/core/today";
import { PageContainer, PageContent, PageLoading } from "@/components/framework";
import { SectionHeader, Text } from "@myos/ui";
import { useHealthController } from "./use-health";
import { HealthDashboard } from "./HealthDashboard";
import { HealthQuickLog } from "./HealthQuickLog";
import { HealthQuickLogDialog } from "./HealthQuickLogDialog";
import { HealthTimeline } from "./HealthTimeline";
import { HealthDateNav } from "./HealthDateNav";

/**
 * Health page (Sprint 2.9). The personal wellness dashboard: a readiness hero,
 * the wellness card grid, a natural-language quick-log and today's timeline.
 * Supports navigating to any past day to review historical health data.
 */
export function HealthPage() {
  const controller = useHealthController();
  const today = localDateISO();
  const isToday = controller.selectedDate === today;

  if (controller.isLoading || !controller.summary) {
    return <PageLoading label="Reading your wellness…" />;
  }

  return (
    <PageContainer width="full" aurora>
      <PageContent stagger className="flex flex-col gap-8 pb-10">
        {/* Date nav always at the very top — tells you exactly whose day you're viewing */}
        <HealthDateNav date={controller.selectedDate} onChange={controller.setSelectedDate} />

        <div className="flex flex-col gap-1">
          <Text variant="heading-l">Health</Text>
          <Text variant="body-s" tone="subtle">
            Sleep, water, food and workouts in one place.
          </Text>
        </div>

        {isToday && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <HealthQuickLogDialog controller={controller} />
              <Text variant="caption" tone="subtle">
                or type it below
              </Text>
            </div>
            <HealthQuickLog onLog={controller.quickLog} />
          </div>
        )}

        <HealthDashboard summary={controller.summary} controller={controller} />

        <section className="flex flex-col gap-2">
          <SectionHeader
            title={isToday ? "Today's timeline" : `${controller.selectedDate} timeline`}
          />
          <HealthTimeline
            hydration={controller.hydration}
            nutrition={controller.nutrition}
            workouts={controller.workouts}
          />
        </section>

        <Text variant="caption" tone="subtle" className="block">
          For keeping your own notes. This isn&rsquo;t medical advice; ask a doctor about anything
          that worries you.
        </Text>
      </PageContent>
    </PageContainer>
  );
}
