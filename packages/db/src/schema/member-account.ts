/**
 * Member accounts — the register of people other than the owner. Each one has a database of their own, so
 * nobody's data ever sits in the same table as somebody else's. This table is only used in the main
 * database; the copy inside a person's own database stays empty.
 */
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const memberAccounts = pgTable("member_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  /** Lower-cased sign-in email. */
  email: text("email").notNull().unique(),
  /** The person's own database. */
  databaseName: text("database_name").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

export type MemberAccountRow = typeof memberAccounts.$inferSelect;
