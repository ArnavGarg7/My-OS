"use client";

import { Clock } from "lucide-react";
import { EmptyState, PageHeader } from "@myos/ui";
import { PageContainer, PageLoading } from "@/components/framework";
import { useShellStore } from "@/lib/shell/store";
import { useTimelinePage } from "./use-timeline-page";
import { TimelineFeed } from "./TimelineFeed";
import { TimelineFilters } from "./TimelineFilters";
import { TimelineSearch } from "./TimelineSearch";
import { TimelineSidebar } from "./TimelineSidebar";

/**
 * Timeline page (Sprint 2.13). The unified, immutable life history — a single
 * editorial vertical feed with source/grouping filters, keyword search and a
 * right rail of highlights, memories and reviews. Selecting an event feeds the
 * shared context panel.
 */
export function TimelinePage() {
  const tl = useTimelinePage();
  const openContextPanel = useShellStore((s) => s.setContextPanelOpen);

  if (tl.isLoading) return <PageLoading label="Opening your history…" />;

  const select = (id: string) => {
    tl.select(id);
    openContextPanel(true);
  };

  // Offer only the filters that match something, and nothing at all while there is no history.
  const filtering = tl.searching || tl.sources.length > 0;
  if (tl.events.length === 0 && !filtering) {
    return (
      <PageContainer aurora>
        <PageHeader title="Timeline" description="Everything you've done, in order." />
        <EmptyState
          icon={Clock}
          title="Your story starts here"
          description="Finish a task, tick a habit or write in your journal, and it appears here."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer aurora>
      <PageHeader title="Timeline" description="Everything you've done, in order." />
      <TimelineSearch value={tl.query} onChange={tl.setQuery} />
      <TimelineFilters
        available={tl.available}
        sources={tl.sources}
        onToggleSource={tl.toggleSource}
        grouping={tl.grouping}
        onGrouping={tl.setGrouping}
        onClear={tl.clearFilters}
      />
      <div className="grid grid-cols-1 gap-8 pb-8 xl:grid-cols-[1fr_18rem]">
        <div className="min-w-0">
          <TimelineFeed
            groups={tl.groups}
            events={tl.events}
            searching={tl.searching}
            selectedId={tl.selectedId}
            onSelect={select}
          />
        </div>
        <aside className="hidden xl:block">
          <TimelineSidebar events={tl.events} onPickDate={(d) => tl.setQuery(d)} />
        </aside>
      </div>
    </PageContainer>
  );
}
