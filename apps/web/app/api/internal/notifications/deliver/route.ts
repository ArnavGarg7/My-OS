import { getDb } from "@/server/db";
import { internalAuth } from "@/server/internal-auth";
import { ownerTimezone } from "@/server/identity/owner";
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
    const result = await deliverDue(db, await ownerTimezone(db));
    return Response.json({ status: "ok", ...result });
  } catch (error) {
    return Response.json(
      { status: "error", message: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
