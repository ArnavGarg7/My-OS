"use client";

import { Plus } from "lucide-react";
import { Card, PageHeader, Text } from "@myos/ui";
import { RECIPE_SUGGESTIONS } from "@myos/core/automation";
import { PageContainer, PageLoading } from "@/components/framework";
import { trpc } from "@/lib/trpc/client";
import { useAutomation } from "./use-automation";
import { AutomationList } from "./AutomationList";
import { AutomationEditor } from "./AutomationEditor";
import { AutomationHistory } from "./AutomationHistory";

/** Automation: the rules you have, a sentence to make another, and what they did lately. */
export function AutomationPage() {
  const a = useAutomation();
  const quiet = trpc.notification.preferences.useQuery().data?.quietHours;

  if (a.isLoading && a.allRules.length === 0) return <PageLoading label="Loading your rules…" />;

  const has = (event: string, kind: string) =>
    a.allRules.some((r) => r.trigger.event === event && r.actions[0]?.kind === kind);
  const ideas = RECIPE_SUGGESTIONS.filter(
    (s) => !has(s.draft.trigger.event, s.draft.actions[0]!.kind),
  );

  return (
    <PageContainer aurora>
      <PageHeader
        title="Automation"
        description="Things the app does for you at a set time, or when something happens."
      />
      <div className="grid items-start gap-6 pb-8 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-8">
          {a.allRules.length > 0 ? (
            <section className="flex flex-col gap-1">
              <Text asChild variant="heading-s">
                <h2>Your rules</h2>
              </Text>
              <AutomationList
                rules={[...a.allRules].sort(
                  (x, y) => Number(x.builtIn) - Number(y.builtIn) || x.name.localeCompare(y.name),
                )}
                onToggle={(r) => (r.status === "enabled" ? a.disable(r.id) : a.enable(r.id))}
                onDelete={a.remove}
              />
            </section>
          ) : null}
          <AutomationHistory records={a.history} rules={a.allRules} />
        </div>

        <div className="order-first flex flex-col gap-6 lg:order-none">
          <Card padding="lg" className="flex flex-col gap-4">
            <Text asChild variant="heading-s">
              <h2>New rule</h2>
            </Text>
            <AutomationEditor
              onCreate={a.create}
              pending={a.pending}
              quietHours={quiet?.enabled ? { start: quiet.start, end: quiet.end } : null}
            />
          </Card>
          {ideas.length > 0 ? (
            <section className="flex flex-col gap-2">
              <Text variant="body-s" tone="muted">
                Or tap one to add it
              </Text>
              <ul className="flex flex-col gap-1.5">
                {ideas.map((s) => (
                  <li key={s.title}>
                    <button
                      type="button"
                      disabled={a.pending}
                      onClick={() => a.create({ ...s.draft, name: s.title })}
                      className="border-border hover:border-accent hover:bg-elevated flex min-h-12 w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left"
                    >
                      <Plus size={15} aria-hidden className="text-accent shrink-0" />
                      <Text variant="body-m">{s.title}</Text>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </PageContainer>
  );
}
