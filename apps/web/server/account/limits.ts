import "server-only";
import { TRPCError } from "@trpc/server";
import type { Account } from "./accounts";

/**
 * Fair-use limits for everyone except the owner. One small server is shared by all, so no single
 * account may fill the disk or flood it. Set far above what a person tapping around can reach.
 */
const CHANGES_PER_MINUTE = 240;
const MAX_BYTES = 150 * 1024 * 1024;
const SIZE_CHECK_MS = 5 * 60 * 1000;

/** Linking outside accounts goes through the owner's own Google/GitHub apps, approved for nobody else. */
const OWNER_ONLY = new Set(["connectors"]);
const FREES_SPACE = /delete|remove|clear|archive|dismiss|unregister/i;

interface Usage {
  minute: number;
  changes: number;
  sizeCheckedAt: number;
  full: boolean;
}
const usage = new Map<string, Usage>();

export async function checkLimits(
  account: Account,
  path: string,
  type: "query" | "mutation" | "subscription",
  now = Date.now(),
): Promise<void> {
  if (account.owner || type !== "mutation") return;
  const [module = "", operation = ""] = path.split(".");
  if (OWNER_ONLY.has(module)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "This isn't available on your account." });
  }

  const minute = Math.floor(now / 60_000);
  const u = usage.get(account.key) ?? { minute, changes: 0, sizeCheckedAt: 0, full: false };
  usage.set(account.key, u);
  if (u.minute !== minute) {
    u.minute = minute;
    u.changes = 0;
  }
  if (++u.changes > CHANGES_PER_MINUTE) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "That's a lot of changes at once. Wait a minute and try again.",
    });
  }

  if (now - u.sizeCheckedAt > SIZE_CHECK_MS) {
    u.sizeCheckedAt = now;
    const [row] = await account.handle.sql<{ bytes: string }[]>`
      SELECT pg_database_size(current_database())::text AS bytes`;
    u.full = Number(row?.bytes ?? 0) > MAX_BYTES;
  }
  if (u.full && !FREES_SPACE.test(operation)) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Your account is full. Delete something you don't need, then try again.",
    });
  }
}
