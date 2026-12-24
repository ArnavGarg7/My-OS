import { internalAuth } from "@/server/internal-auth";
import { forEachAccount } from "@/server/account";
import { tick } from "@/server/automation/clock";
import { findOwner } from "@/server/identity/owner";
import { deliverDue } from "@/server/notification/service";

/**
 * Deliver queued notifications whose time has come (snoozed, scheduled, held by quiet hours), for every
 * account. The worker calls this every minute, so a one-hour snooze really does come back an hour later.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const denied = internalAuth(req);
  if (denied) return denied;
  try {
    const { owner, members, failed } = await forEachAccount(async ({ handle: { db } }) => {
      const prefs = (await findOwner(db))?.prefs;
      const timezone = prefs?.timezone ?? "UTC";
      const delivered = await deliverDue(db, timezone);
      // The same minute clock runs the automations. One failing must not stop the other.
      const automations = await tick(db, {
        timezone,
        preferredStartOfDay: prefs?.preferredStartOfDay ?? "09:00",
        preferredEndOfDay: prefs?.preferredEndOfDay ?? "18:00",
      }).catch((e: unknown) => ({ failure: e instanceof Error ? e.message : "unknown" }));
      return { ...delivered, automations };
    });
    if ("error" in owner) throw new Error(owner.error);
    return Response.json({ status: "ok", ...owner, members, failed });
  } catch (error) {
    return Response.json(
      { status: "error", message: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
