"use client";

import dynamic from "next/dynamic";
import {
  PageContainer,
  PageContent,
  PageHeader,
  PageLoading,
  PageTabs,
} from "@/components/framework";
import { useIntelligence } from "./use-intelligence";
import { ExecutiveSummary } from "./ExecutiveSummary";
import { AttentionPanel } from "./AttentionPanel";
import { LifeAreas } from "./LifeAreas";
import { Scorecards } from "./Scorecards";
import { Trends } from "./Trends";
import { PriorityMatrix } from "./PriorityMatrix";
import { Milestones } from "./Milestones";
import { Achievements } from "./Achievements";
import { Reviews } from "./Reviews";
import { Reports } from "./Reports";
import { Collections } from "./Collections";
import { DashboardLayout } from "./DashboardLayout";

/**
 * Dashboard (Sprint 4.4). The executive layer — a single view over every deterministic
 * subsystem. Everything here is COMPOSED from read models the owning modules produced; the
 * dashboard computes nothing. The Wheel of Life is the one heavy visualization, so it is
 * lazy-loaded (dynamic import, client-only) to keep the initial payload small.
 */
const WheelOfLife = dynamic(() => import("./WheelOfLife").then((m) => m.WheelOfLife), {
  ssr: false,
  loading: () => <PageLoading label="Drawing the wheel…" />,
});

export function Dashboard() {
  const i = useIntelligence();

  if (i.isLoading) return <PageLoading label="Putting it together…" />;

  // Without anything logged a scorecard is only defaults.
  const untracked = new Set<string>(i.lifeAreas.filter((a) => !a.hasData).map((a) => a.area));

  return (
    <PageContainer>
      <PageHeader
        title="Life balance"
        description="How each part of your life is going, based on what you log."
      />
      <PageContent>
        {i.dashboard?.summary.tracked ? <ExecutiveSummary summary={i.dashboard.summary} /> : null}

        <PageTabs
          main={[
            {
              value: "overview",
              label: "Overview",
              content: (
                <>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <DashboardLayout title="Wheel of Life">
                      <WheelOfLife slices={i.wheel} />
                    </DashboardLayout>
                    <DashboardLayout title="Life areas">
                      <LifeAreas areas={i.lifeAreas} />
                    </DashboardLayout>
                  </div>
                </>
              ),
            },
            {
              value: "attention",
              label: "Needs attention",
              content: (
                <>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <DashboardLayout title="Needs attention">
                      <AttentionPanel items={i.attention} />
                    </DashboardLayout>
                    <DashboardLayout title="Do first">
                      <PriorityMatrix items={i.matrix} />
                    </DashboardLayout>
                  </div>
                </>
              ),
            },
            {
              value: "milestones",
              label: "Milestones",
              content: (
                <>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <DashboardLayout title="Milestones">
                      <Milestones milestones={i.milestones} />
                    </DashboardLayout>
                    <DashboardLayout title="Achievements">
                      <Achievements achievements={i.achievements} />
                    </DashboardLayout>
                  </div>
                </>
              ),
            },
            {
              value: "reviews",
              label: "Reviews",
              content: (
                <>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <DashboardLayout title="Reviews">
                      <Reviews reviews={i.reviews} onGenerate={i.generateReview} />
                    </DashboardLayout>
                    <DashboardLayout title="Reports">
                      <Reports reports={i.reports} onGenerate={i.generateReport} />
                    </DashboardLayout>
                  </div>
                </>
              ),
            },
          ]}
          more={[
            {
              value: "scorecards",
              label: "Scorecards",
              content: (
                <>
                  <Scorecards cards={i.scorecards.filter((c) => !untracked.has(c.key))} />
                </>
              ),
            },
            {
              value: "trends",
              label: "Trends",
              content: (
                <>
                  <DashboardLayout title="Trends">
                    <Trends trends={i.trends} />
                  </DashboardLayout>
                </>
              ),
            },
            {
              value: "collections",
              label: "Collections",
              content: (
                <>
                  <Collections
                    collections={i.collections}
                    onCreate={i.createCollection}
                    onDelete={i.deleteCollection}
                  />
                </>
              ),
            },
          ]}
        />
      </PageContent>
    </PageContainer>
  );
}
