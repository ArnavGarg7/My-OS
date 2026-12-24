import "server-only";
import type { CalendarEvent, CalendarProvider, SyncResult } from "@myos/core/calendar";
import type { Database } from "@myos/db";
import * as repo from "./repository";
import { eventRowToEvent } from "./mapper";
import { googleProvider } from "./providers/google";
import { outlookProvider } from "./providers/outlook";
import { appleProvider } from "./providers/apple";
import { icsProvider, type ProviderAdapter } from "./providers/ics";

/**
 * Calendar sync engine (Sprint 2.7). Provider-agnostic pipeline:
 * fetch → normalize → diff → merge → persist → log. Afterwards the app holds exactly the
 * events the provider has for the synced span, however often it runs. Provider-specific logic
 * lives only in the adapters.
 */
const PROVIDERS: Record<Exclude<CalendarProvider, "local">, ProviderAdapter> = {
  google: googleProvider,
  outlook: outlookProvider,
  apple: appleProvider,
  ics: icsProvider,
};

/** What makes two events the same one. Instants, not text: the same moment can be written many ways. */
function eventKey(e: { title: string; startAt: string; endAt: string }): string {
  return `${e.title}|${Date.parse(e.startAt)}|${Date.parse(e.endAt)}`;
}

export async function runSync(db: Database, provider: CalendarProvider): Promise<SyncResult> {
  if (provider === "local") {
    return { provider, status: "success", imported: 0, updated: 0, deleted: 0 };
  }
  const adapter = PROVIDERS[provider];
  const calendarId = await repo.ensurePrimary(db);

  try {
    const { events: fetched, from, to } = await adapter.fetch(db);
    const mine = (await repo.listEvents(db, { from, to }))
      .map(eventRowToEvent)
      .filter((e) => e.source === provider);
    const known = new Map<string, CalendarEvent[]>();
    for (const e of mine) known.set(eventKey(e), [...(known.get(eventKey(e)) ?? []), e]);

    let imported = 0;
    let updated = 0;
    for (const raw of fetched) {
      const event: CalendarEvent = { ...raw, calendarId };
      const match = known.get(eventKey(event))?.shift();
      if (match) {
        await repo.updateEvent(db, match.id, { ...event, id: match.id });
        updated += 1;
      } else {
        await repo.insertEvent(db, event);
        imported += 1;
      }
    }

    // Whatever is left was cancelled or moved at the provider, or is a copy from an earlier sync.
    const gone = [...known.values()].flat();
    for (const e of gone) await repo.deleteEvent(db, e.id);

    await repo.markSynced(db, calendarId);
    await repo.logSync(db, {
      provider,
      status: "success",
      imported,
      updated,
      deleted: gone.length,
    });
    return { provider, status: "success", imported, updated, deleted: gone.length };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Sync failed";
    await repo.logSync(db, {
      provider,
      status: "error",
      imported: 0,
      updated: 0,
      deleted: 0,
      error,
    });
    return { provider, status: "error", imported: 0, updated: 0, deleted: 0, error };
  }
}

export const AVAILABLE_PROVIDERS = Object.keys(PROVIDERS) as CalendarProvider[];
