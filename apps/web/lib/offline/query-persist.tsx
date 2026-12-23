"use client";

import { useEffect, type ReactNode } from "react";
import { dehydrate, hydrate, useQueryClient } from "@tanstack/react-query";
import { kvGet, kvSet } from "./idb";

/**
 * Query-cache persistence (Stage 8) — makes offline READS survive a refresh/reopen. On
 * mount it hydrates the React Query cache from IndexedDB (so a cold offline load shows the
 * last-known Command Center / Today / Tasks etc.), then throttle-persists successful
 * queries back. SECURITY: only allowlisted, everyday modules are written to the device (see
 * OFFLINE_MODULES), and signing out wipes the store (`clearDeviceData`).
 */
const CACHE_KEY = "query-cache";
const THROTTLE_MS = 3000;

/**
 * Modules allowed on the device for offline reading. An allowlist: health, money, journal, notes,
 * vault, chat and anything added later stay off the device unless someone decides otherwise here.
 */
const OFFLINE_MODULES = new Set([
  "me",
  "today",
  "task",
  "calendar",
  "planner",
  "life",
  "focus",
  "project",
  "goal",
  "education",
  "chief",
]);
/** `life` also holds medical procedures; only its habit reads may be kept. */
const LIFE_READS = new Set(["today", "listHabits", "habitStreaks"]);

function mayPersist(key: readonly unknown[]): boolean {
  const path = Array.isArray(key[0]) ? (key[0] as string[]) : [];
  const [module, op] = path;
  if (!module || !OFFLINE_MODULES.has(module)) return false;
  return module !== "life" || LIFE_READS.has(op ?? "");
}

export function QueryPersistence({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // Hydrate last-known data first so an offline cold start isn't blank.
    void kvGet<ReturnType<typeof dehydrate>>(CACHE_KEY).then((snapshot) => {
      if (!cancelled && snapshot) {
        try {
          hydrate(queryClient, snapshot);
        } catch {
          /* stale/incompatible snapshot — ignore, fetch fresh */
        }
      }
    });

    const flush = () => {
      timer = null;
      try {
        void kvSet(
          CACHE_KEY,
          dehydrate(queryClient, {
            shouldDehydrateQuery: (q) => q.state.status === "success" && mayPersist(q.queryKey),
          }),
        );
      } catch {
        /* best-effort */
      }
    };
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      if (timer) return;
      timer = setTimeout(flush, THROTTLE_MS);
    });

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [queryClient]);

  return <>{children}</>;
}
