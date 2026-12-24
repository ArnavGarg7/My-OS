import { getDb } from "@/server/db";
import { internalAuth } from "@/server/internal-auth";
import { tick } from "@/server/automation/clock";
import { findOwner } from "@/server/identity/owner";
import { deliverDue } from "@/server/notification/service";

/**
 * Deliver queued notifications whose time has come (snoozed, scheduled, held by quiet hours). The
 * worker calls this every minute, so a one-hour snooze really does come back an hour later.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const denied = internalAuth(req);
  if (denied) return denied;
  try {
    const { db } = getDb();
    const prefs = (await findOwner(db))?.prefs;
    const timezone = prefs?.timezone ?? "UTC";
    const result = await deliverDue(db, timezone);
    // The same minute clock runs the automations. One failing must not stop the other.
    const automations = await tick(db, {
      timezone,
      preferredStartOfDay: prefs?.preferredStartOfDay ?? "09:00",
      preferredEndOfDay: prefs?.preferredEndOfDay ?? "18:00",
    }).catch((e: unknown) => ({ error: e instanceof Error ? e.message : "unknown" }));
    return Response.json({ status: "ok", ...result, automations });
  } catch (error) {
    return Response.json(
      { status: "error", message: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
