"use client";

import { PageHeader } from "@myos/ui";
import { PageContainer, PageLoading, PageTabs } from "@/components/framework";
import { useAutomation } from "./use-automation";
import { AutomationFilters } from "./AutomationFilters";
import { AutomationList } from "./AutomationList";
import { AutomationEditor } from "./AutomationEditor";
import { AutomationInspector } from "./AutomationInspector";
import { AutomationHistory } from "./AutomationHistory";
import { AutomationStatistics } from "./AutomationStatistics";

/**
 * AutomationPage (Sprint 3.4). The /automation route — where My OS runs itself. A
 * readable, editorial rule center: rules list + inspector, a create editor, execution
 * history and portfolio statistics. Deterministic; no node graph.
 */
export function AutomationPage() {
  const a = useAutomation();

  if (a.isLoading && a.allRules.length === 0) {
    return <PageLoading label="Loading automations…" />;
  }

  const toggle = (rule: { id: string; status: string }) =>
    rule.status === "enabled" ? a.disable(rule.id) : a.enable(rule.id);

  return (
    <PageContainer aurora>
      <PageHeader
        title="Automation"
        description="Things the app does by itself when something happens. Switch off any you don't want."
      />

      <PageTabs
        main={[
          {
            value: "rules",
            label: "Rules",
            content: (
              <>
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="flex flex-col gap-3">
                    <AutomationFilters view={a.view} onChange={a.setView} />
                    <AutomationList
                      rules={a.rules}
                      selectedId={a.selectedId}
                      onSelect={a.setSelectedId}
                      onToggle={(rule) => toggle(rule)}
                      onExecute={a.execute}
                      onDelete={a.remove}
                    />
                  </div>
                  <div>
                    {a.selected ? (
                      <AutomationInspector
                        rule={a.selected}
                        onToggle={() => toggle(a.selected!)}
                        onExecute={() => a.execute(a.selected!.id)}
                        onPreview={() => a.preview(a.selected!.id)}
                      />
                    ) : (
                      <p className="text-fg-subtle text-sm">Pick a rule to see what it does.</p>
                    )}
                  </div>
                </div>
              </>
            ),
          },
          {
            value: "create",
            label: "New rule",
            content: (
              <>
                <div className="max-w-xl">
                  <AutomationEditor onCreate={a.create} pending={a.pending} />
                </div>
              </>
            ),
          },
          {
            value: "history",
            label: "History",
            content: (
              <>
                <AutomationHistory records={a.history} />
              </>
            ),
          },
        ]}
        more={
          a.portfolio && a.history.length > 0
            ? [
                {
                  value: "stats",
                  label: "Numbers",
                  content: <AutomationStatistics portfolio={a.portfolio} />,
                },
              ]
            : []
        }
      />
    </PageContainer>
  );
}
