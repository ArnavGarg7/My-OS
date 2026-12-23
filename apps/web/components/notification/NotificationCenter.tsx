"use client";

import { CheckCheck, RefreshCw, Trash2 } from "lucide-react";
import { Button, PageHeader } from "@myos/ui";
import { PageContainer, PageLoading, PageTabs } from "@/components/framework";
import { useNotification } from "./use-notification";
import { NotificationList } from "./NotificationList";
import { NotificationFilters } from "./NotificationFilters";
import { NotificationHistory } from "./NotificationHistory";
import { NotificationPreferences } from "./NotificationPreferences";
import { NotificationSettings } from "./NotificationSettings";
import { ProactivePanel } from "@/components/proactive/ProactivePanel";

/**
 * NotificationCenter (Sprint 3.3). The /notifications page — the editorial home for
 * every notification. Tabs for the inbox, history and preferences. Deterministic; the
 * engine decides what exists, this reflects + acts on it.
 */
export function NotificationCenter() {
  const n = useNotification();

  if (n.isLoading && n.notifications.length === 0 && !n.count) {
    return <PageLoading label="Loading notifications…" />;
  }

  return (
    <PageContainer>
      <PageHeader title="Notifications" description="Reminders and anything that needs you." />
      <PageTabs
        main={[
          {
            value: "inbox",
            label: "New",
            content: (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={n.generate}
                    disabled={n.generating}
                  >
                    <RefreshCw size={13} aria-hidden /> Check now
                  </Button>
                  {n.notifications.length > 0 ? (
                    <>
                      <Button size="sm" variant="ghost" onClick={n.markAllRead}>
                        <CheckCheck size={13} aria-hidden /> Mark all read
                      </Button>
                      <Button size="sm" variant="ghost" onClick={n.dismissAll}>
                        <Trash2 size={13} aria-hidden /> Dismiss all
                      </Button>
                    </>
                  ) : null}
                </div>
                <NotificationFilters filter={n.filter} onChange={n.setFilter} />
                <NotificationList
                  notifications={n.notifications}
                  onComplete={n.complete}
                  onDismiss={n.dismiss}
                  onSnooze={(id) => n.snooze(id, "30m")}
                />
                <ProactivePanel />
              </div>
            ),
          },
          {
            value: "history",
            label: "Earlier",
            content: <NotificationHistory entries={n.history} />,
          },
          {
            value: "preferences",
            label: "What to send",
            content: n.preferences ? (
              <div className="flex max-w-xl flex-col gap-6">
                <NotificationPreferences
                  preferences={n.preferences}
                  onUpdate={n.updatePreference}
                />
                <NotificationSettings preferences={n.preferences} onUpdate={n.updatePreference} />
              </div>
            ) : null,
          },
        ]}
      />
    </PageContainer>
  );
}
