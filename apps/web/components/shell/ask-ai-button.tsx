"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { cn } from "@myos/ui";

/** The way into the AI conversation — first thing in the sidebar and the phone drawer. */
export function AskAiButton({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: (() => void) | undefined;
}) {
  return (
    <Link
      href="/chief/chat"
      onClick={() => onNavigate?.()}
      aria-label="Ask AI"
      title="Ask AI"
      className={cn(
        "bg-accent-muted text-accent-fg hover:border-accent border-accent-border focus-visible:ring-ring flex items-center justify-center gap-2 border outline-none transition-colors focus-visible:ring-2",
        collapsed ? "mx-auto size-9 rounded-full" : "text-body-m min-h-10 w-full rounded-lg",
      )}
    >
      <MessageCircle size={16} aria-hidden />
      {collapsed ? null : "Ask AI"}
    </Link>
  );
}
