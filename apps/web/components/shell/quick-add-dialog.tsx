"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@myos/ui";
import { useShellStore } from "@/lib/shell/store";
import { InboxQuickAdd } from "@/components/inbox/InboxQuickAdd";
import { AddBox } from "@/components/today/AddBox";

/**
 * Add, from anywhere. Opens on the same add box as Today. When something asks for a specific capture
 * type (a journal line, an idea for the inbox) it opens on the inbox form instead.
 */
export function QuickAddDialog() {
  const open = useShellStore((state) => state.quickAddOpen);
  const setOpen = useShellStore((state) => state.setQuickAddOpen);
  const type = useShellStore((state) => state.quickAddType);
  const setQuickAddType = useShellStore((state) => state.setQuickAddType);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setQuickAddType(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Add</DialogTitle>
          <DialogDescription>
            {type ? "Save it to your inbox and sort it out later." : "Type it or say it."}
          </DialogDescription>
        </DialogHeader>
        {!open ? null : type ? (
          <InboxQuickAdd />
        ) : (
          <AddBox autoFocus onDone={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
