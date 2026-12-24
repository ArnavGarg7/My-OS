import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { isOpenSignup, loadRootEnv, parseServerEnv } from "@myos/shared/env";
import { isAccountDatabase, templateDatabaseName, urlForDatabase } from "./accounts";

loadRootEnv();

const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

/** Extensions + migrations for one database. Safe to run again: applied migrations are skipped. */
async function migrateDatabase(url: string): Promise<void> {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await sql`CREATE EXTENSION IF NOT EXISTS vector`;
    await sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`;
    await sql`CREATE EXTENSION IF NOT EXISTS citext`;
    await migrate(drizzle(sql), { migrationsFolder });
  } finally {
    await sql.end();
  }
}

/**
 * Migration runner (04 §11). The main database first, then the template new accounts are copied from,
 * then every account's own database, so all of them are always on the same version as the app.
 */
async function main(): Promise<void> {
  const env = parseServerEnv();
  const url = env.DATABASE_URL;
  await migrateDatabase(url);
  console.log("[db:migrate] main database up to date");

  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const rows = await sql<{ name: string }[]>`SELECT database_name AS name FROM member_accounts`;
    if (!isOpenSignup(env) && rows.length === 0) return;

    const template = templateDatabaseName(url);
    const [exists] = await sql`SELECT 1 FROM pg_database WHERE datname = ${template}`;
    if (!exists) await sql`CREATE DATABASE ${sql(template)}`;
    await migrateDatabase(urlForDatabase(url, template));
    console.log("[db:migrate] template for new accounts up to date");

    for (const { name } of rows) {
      if (!isAccountDatabase(url, name)) continue;
      await migrateDatabase(urlForDatabase(url, name));
    }
    console.log(`[db:migrate] ${rows.length} account database(s) up to date`);
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error("[db:migrate] FAILED:", error);
  process.exit(1);
});
