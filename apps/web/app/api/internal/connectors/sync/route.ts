import { runInScope } from "@/server/account";
import { getDb } from "@/server/db";
import { internalAuth } from "@/server/internal-auth";
import { syncAllConnected } from "@/server/connectors/service";
import { ownerTimezone } from "@/server/identity/owner";

/**
 * Internal connector auto-sync endpoint (Stage B, background sync). The worker's pg-boss cron POSTs
 * here on a schedule so live connectors (Google Calendar/Gmail/Drive, GitHub) stay fresh without the
 * user clicking "Sync now". Guarded by the shared secret: disabled (503) when `MYOS_INTERNAL_SECRET`
 * is unset. Resolves the single owner's timezone (like the proactive tick) and runs the same sync
 * path as the UI — no new logic, sample-only accounts are skipped.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const denied = internalAuth(req);
  if (denied) return denied;
  try {
    const { db } = getDb();
    // Connectors belong to the owner only, so the main database is the only one to sync.
    const result = await runInScope({ key: "owner", owner: true }, async () =>
      syncAllConnected(db, await ownerTimezone(db)),
    );
    return Response.json({ status: "ok", ...result, ts: new Date().toISOString() });
  } catch (error) {
    return Response.json(
      { status: "error", message: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
