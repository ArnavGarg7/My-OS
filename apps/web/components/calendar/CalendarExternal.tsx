"use client";

import Link from "next/link";
import { Plug } from "lucide-react";
import { Button, Text } from "@myos/ui";
import { useNav } from "@/lib/shell/use-nav";
import { trpc } from "@/lib/trpc/client";

function ago(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)}h ago`;
  return new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });
}

/**
 * Whether an outside calendar is connected, and how fresh it is. Its events are on the calendar itself,
 * so they are not listed again here.
 */
export function CalendarExternal() {
  const { isOwner } = useNav();
  const { data } = trpc.connectors.calendarActivity.useQuery(undefined, {
    staleTime: 60_000,
    enabled: isOwner,
  });
  if (!data) return null;

  return (
    <section className="flex flex-col gap-2">
      <Text variant="label" tone="subtle">
        Google Calendar
      </Text>
      {data.connected ? (
        <Text variant="body-s" tone="muted">
          Connected{data.lastSyncAt ? ` · updated ${ago(data.lastSyncAt)}` : ""}
        </Text>
      ) : (
        <>
          <Text variant="body-s" tone="muted">
            Bring your events in so planning works around them.
          </Text>
          <Button asChild variant="secondary" size="sm" className="self-start">
            <Link href="/connectors">
              <Plug size={13} aria-hidden /> Connect
            </Link>
          </Button>
        </>
      )}
    </section>
  );
}
