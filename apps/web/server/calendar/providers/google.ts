import "server-only";
import type { Database } from "@myos/db";
import { offsetMinutes, type CalendarEvent } from "@myos/core/calendar";
import type { ProviderAdapter } from "./ics";
import * as connectorRepo from "../../connectors/repository";
import { decryptSecret } from "../../connectors/vault";
import { refreshTokens, type TokenBundle } from "../../connectors/oauth";

async function getLiveToken(db: Database): Promise<string | null> {
  const accounts = await connectorRepo.listAccounts(db).catch(() => []);
  const acc = accounts.find((a) => a.providerId === "google-calendar");
  if (!acc) return null;
  const cred = await connectorRepo.loadCredential(db, acc.id).catch(() => null);
  if (!cred) return null;
  let bundle: TokenBundle;
  try {
    bundle = JSON.parse(decryptSecret(cred.sealed)) as TokenBundle;
  } catch {
    return null;
  }
  const expiringSoon =
    bundle.expiresAt !== null && new Date(bundle.expiresAt).getTime() - Date.now() < 60_000;
  if (expiringSoon && bundle.refreshToken) {
    const refreshed = await refreshTokens("google-calendar", bundle.refreshToken).catch(() => null);
    if (refreshed?.accessToken) {
      bundle = refreshed;
      await connectorRepo.updateCredential(db, acc.id, cred.sealed, "•••live").catch(() => {});
    }
  }
  return bundle.accessToken || null;
}

export interface GoogleApiEvent {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  created?: string;
  updated?: string;
  start?: { dateTime?: string; date?: string; timeZone?: string };
  end?: { dateTime?: string; date?: string; timeZone?: string };
}

/** Midnight of a calendar date in a time zone, as an instant. */
function midnight(date: string, timeZone: string): Date {
  const utc = `${date}T00:00:00.000Z`;
  return new Date(Date.parse(utc) - offsetMinutes(utc, timeZone) * 60_000);
}

/** Google writes "+05:30" offsets and date-only all-day events; the app keeps plain UTC instants. */
export function toCalendarEvent(e: GoogleApiEvent, calendarZone: string): CalendarEvent | null {
  const start = e.start?.dateTime
    ? new Date(e.start.dateTime)
    : e.start?.date
      ? midnight(e.start.date, calendarZone)
      : null;
  if (!start || e.status === "cancelled") return null;
  const end = e.end?.dateTime
    ? new Date(e.end.dateTime)
    : e.end?.date
      ? // An all-day end date is the day AFTER the last one.
        new Date(midnight(e.end.date, calendarZone).getTime() - 1000)
      : start;
  const now = new Date().toISOString();
  return {
    id: "",
    title: e.summary || "(untitled event)",
    description: e.description || "",
    calendarId: "",
    location: e.location || "",
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    timezone: e.start?.timeZone || calendarZone,
    allDay: Boolean(e.start?.date),
    status: e.status === "tentative" ? "tentative" : "confirmed",
    source: "google",
    recurrenceRule: null,
    recurrenceParent: null,
    createdAt: e.created || now,
    updatedAt: e.updated || now,
  };
}

const MAX_PAGES = 20;

/** Google Calendar: the last 30 days and the next 180 of the primary calendar. */
export const googleProvider: ProviderAdapter = {
  name: "google",
  async fetch(db) {
    const token = await getLiveToken(db);
    if (!token) throw new Error("Connect Google Calendar on the Connectors page first.");

    const from = new Date(Date.now() - 30 * 86_400_000);
    const to = new Date(Date.now() + 180 * 86_400_000);
    const params = new URLSearchParams({
      singleEvents: "true",
      orderBy: "startTime",
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      maxResults: "250",
    });

    const events: CalendarEvent[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
        { headers: { authorization: `Bearer ${token}` } },
      );
      if (!res.ok)
        throw new Error(`Google Calendar didn't answer (${res.status}). Try again later.`);
      const data = (await res.json()) as {
        items?: GoogleApiEvent[];
        nextPageToken?: string;
        timeZone?: string;
      };
      for (const item of data.items ?? []) {
        const event = toCalendarEvent(item, data.timeZone ?? "UTC");
        if (event) events.push(event);
      }
      if (!data.nextPageToken) return { events, from, to };
      params.set("pageToken", data.nextPageToken);
    }
    throw new Error("This calendar is too large to sync.");
  },
};
