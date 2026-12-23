"use client";

import { PageHeader } from "@myos/ui";
import { PageContainer, PageLoading, PageTabs } from "@/components/framework";
import { useOrchestration } from "./use-orchestration";
import { SummaryView } from "./SummaryView";
import { PipelineView } from "./PipelineView";
import { ExecutionPreview } from "./ExecutionPreview";
import { RunHistory } from "./RunHistory";
import { OrchestrationInspector } from "./OrchestrationInspector";
import { RecoveryView } from "./RecoveryView";
import { StatisticsView } from "./StatisticsView";

/**
 * OrchestrationPage (Sprint 3.5). The /orchestration route — where My OS runs itself as
 * one system. A readable, editorial control center: system status, the ten cross-module
 * pipelines, run history + inspector, recovery and statistics. Deterministic; no node
 * editor — every pipeline is a fixed, transparent, acyclic chain of existing engines.
 */
export function OrchestrationPage() {
  const o = useOrchestration();

  if (o.isLoading && o.history.length === 0 && !o.summary) {
    return <PageLoading label="Loading…" />;
  }

  return (
    <PageContainer>
      <PageHeader
        title="Orchestration"
        description="What the app updates by itself when something changes. Useful when something looks stuck."
      />

      {o.summary ? <SummaryView summary={o.summary} /> : null}

      <PageTabs
        main={[
          {
            value: "pipelines",
            label: "What runs",
            content: (
              <>
                <div className="flex flex-col gap-4">
                  {o.preview ? <ExecutionPreview plan={o.preview} /> : null}
                  <PipelineView onRun={o.runEvent} onPreview={o.previewEvent} pending={o.pending} />
                </div>
              </>
            ),
          },
          {
            value: "history",
            label: "History",
            content: (
              <>
                <div className="grid gap-6 lg:grid-cols-2">
                  <RunHistory
                    runs={o.history}
                    selectedId={o.selectedId}
                    onSelect={o.setSelectedId}
                  />
                  <div>
                    {o.selected ? (
                      <OrchestrationInspector run={o.selected} />
                    ) : (
                      <p className="text-fg-subtle text-sm">Pick a run to see its steps.</p>
                    )}
                  </div>
                </div>
              </>
            ),
          },
        ]}
        more={[
          {
            value: "recovery",
            label: "Problems",
            content: (
              <>
                <RecoveryView
                  failures={o.failures}
                  recovery={o.recovery.map((r) => ({
                    id: r.id,
                    module: r.module,
                    strategy: r.strategy,
                    reason: r.reason,
                  }))}
                />
              </>
            ),
          },
          {
            value: "stats",
            label: "Numbers",
            content: <>{o.statistics ? <StatisticsView statistics={o.statistics} /> : null}</>,
          },
        ]}
      />
    </PageContainer>
  );
}
