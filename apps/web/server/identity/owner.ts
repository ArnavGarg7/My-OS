import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { authUsers, userPreferences } from "@myos/db/schema";
import type { Database } from "@myos/db";

/**
 * The owner, for background jobs that have no signed-in request. An install can hold more than one
 * `auth_users` row (sign-in backends changed over time), so pick the one in real use: onboarded first,
 * then most recently active — never an arbitrary `LIMIT 1`.
 */
export async function findOwner(db: Database) {
  const [row] = await db
    .select({ id: authUsers.id, prefs: userPreferences })
    .from(authUsers)
    .innerJoin(userPreferences, eq(userPreferences.userId, authUsers.id))
    .orderBy(sql`${userPreferences.onboardedAt} is null`, desc(userPreferences.updatedAt))
    .limit(1);
  return row ?? null;
}

export async function ownerTimezone(db: Database): Promise<string> {
  return (await findOwner(db).catch(() => null))?.prefs.timezone ?? "UTC";
}
