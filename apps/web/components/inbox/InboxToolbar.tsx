"use client";

import { Plus } from "lucide-react";
import { Button, Text } from "@myos/ui";
import { useShellStore } from "@/lib/shell/store";
import { InboxSearch } from "./InboxSearch";
import { InboxFilters } from "./InboxFilters";
import type { useInbox } from "./use-inbox";

/**
 * Inbox toolbar (Sprint 2.4): search · filter · sort · capture. Capture opens
 * the shared Quick Add overlay (which now captures into the inbox).
 */
export function InboxToolbar({ inbox }: { inbox: ReturnType<typeof useInbox> }) {
  const setQuickAddType = useShellStore((s) => s.setQuickAddType);
  const openQuickAdd = useShellStore((s) => s.setQuickAddOpen);

  // Until something has been saved (or a filter hides it all) the controls have nothing to act on.
  const used =
    inbox.view.length > 0 || inbox.text !== "" || inbox.status !== "new" || inbox.type !== null;

  return (
    <div className="border-border flex flex-col gap-3 border-b p-4">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          {used ? (
            <InboxSearch value={inbox.text} onChange={inbox.setText} />
          ) : (
            <Text variant="body-m" tone="muted">
              A place for loose thoughts, links and notes to sort out later.
            </Text>
          )}
        </div>
        <Button
          leftIcon={<Plus size={15} aria-hidden />}
          onClick={() => {
            // Without a type the Add box opens, and that turns loose text into a task.
            setQuickAddType("text");
            openQuickAdd(true);
          }}
        >
          Save something
        </Button>
      </div>
      {used ? (
        <InboxFilters
          status={inbox.status}
          onStatus={inbox.setStatus}
          type={inbox.type}
          onType={inbox.setType}
          sort={inbox.sort}
          onSort={inbox.setSort}
        />
      ) : null}
    </div>
  );
}
