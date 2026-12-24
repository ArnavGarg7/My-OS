import "server-only";
import type { CalendarEvent } from "@myos/core/calendar";
import type { Database } from "@myos/db";

/**
 * Provider adapter contract (Sprint 2.7). Each adapter fetches raw events and normalizes them to the
 * domain `CalendarEvent` shape. An adapter that can't reach its service THROWS: sync removes events the
 * provider no longer has, so a failure must never look like an empty or made-up calendar.
 */
export interface ProviderSnapshot {
  events: CalendarEvent[];
  /** The span the provider answered for. Inside it, `events` is everything there is. */
  from: Date;
  to: Date;
}

export interface ProviderAdapter {
  name: "google" | "outlook" | "apple" | "ics";
  fetch(db: Database): Promise<ProviderSnapshot>;
}

/** A provider the app has no live connection for. */
export function unavailable(name: ProviderAdapter["name"], message: string): ProviderAdapter {
  return {
    name,
    fetch: async () => {
      throw new Error(message);
    },
  };
}

export const icsProvider = unavailable("ics", "Use Import to add an .ics file.");
