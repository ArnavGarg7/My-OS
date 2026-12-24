/**
 * Give a server its own encryption key: re-lock everything that was sealed with the built-in default (or
 * left as plain text) with the secret in `MYOS_NEW_DATA_KEY`. Run by `scripts/ops/set-encryption-key.sh`
 * while the app is stopped.
 *
 * All or nothing per database: one transaction, checked before it is kept. A single value that no known
 * key opens cancels it. Safe to run again: values already under the new key are left alone.
 */
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { getTableColumns, getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import postgres from "postgres";
import { loadRootEnv, parseServerEnv } from "@myos/shared/env";
import { isAccountDatabase, urlForDatabase } from "./accounts";
import { DEFAULT_DATA_SECRET, deriveDataKey, isSealed, openWith, sealWith } from "./crypto";
import * as schema from "./schema";

type Tx = postgres.TransactionSql;

/** Every `encryptedText` column in the schema, found by what it does rather than by a list to maintain. */
function encryptedColumns(): [table: string, column: string][] {
  const found: [string, string][] = [];
  for (const table of Object.values(schema)) {
    if (!is(table, PgTable)) continue;
    for (const column of Object.values(getTableColumns(table))) {
      if (column.columnType !== "PgCustomColumn" || column.getSQLType() !== "text") continue;
      if (isSealed(String(column.mapToDriverValue("x"))))
        found.push([getTableName(table), column.name]);
    }
  }
  return found;
}

async function rekeyFields(tx: Tx, oldKeys: Buffer[], newKey: Buffer): Promise<number> {
  let changed = 0;
  for (const [table, column] of encryptedColumns()) {
    const rows = await tx<{ value: string }[]>`
      SELECT DISTINCT ${tx(column)} AS value FROM ${tx(table)} WHERE ${tx(column)} <> ''`;
    for (const { value } of rows) {
      if (isSealed(value) && openWith(newKey, value) !== null) continue;
      const plain = isSealed(value)
        ? oldKeys.map((k) => openWith(k, value)).find((p) => p !== null)
        : value;
      if (plain === undefined || plain === null) {
        throw new Error(`a value in ${table}.${column} doesn't open with any known key`);
      }
      const sealed = sealWith(newKey, plain);
      if (openWith(newKey, sealed) !== plain) throw new Error(`check failed in ${table}.${column}`);
      await tx`UPDATE ${tx(table)} SET ${tx(column)} = ${sealed} WHERE ${tx(column)} = ${value}`;
      changed += 1;
    }
  }
  return changed;
}

/** Linked accounts keep their tokens under a secret of their own (apps/web/server/connectors/vault.ts). */
const connectorKey = (secret: string) => scryptSync(secret, "myos-connector-vault", 32);
const DEFAULT_CONNECTOR_SECRET = "myos-connector-dev-key-offline-only";

interface SealedToken {
  id: string;
  ciphertext: string;
  iv: string;
  tag: string;
}

function openToken(key: Buffer, row: SealedToken): Buffer | null {
  try {
    const d = createDecipheriv("aes-256-gcm", key, Buffer.from(row.iv, "base64"));
    d.setAuthTag(Buffer.from(row.tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(row.ciphertext, "base64")), d.final()]);
  } catch {
    return null;
  }
}

async function rekeyConnectors(tx: Tx, newKey: Buffer): Promise<number> {
  const oldKey = connectorKey(DEFAULT_CONNECTOR_SECRET);
  const rows = await tx<SealedToken[]>`SELECT id, ciphertext, iv, tag FROM connector_credentials`;
  let changed = 0;
  for (const row of rows) {
    if (openToken(newKey, row)) continue;
    const plain = openToken(oldKey, row);
    if (!plain) throw new Error("a linked account's token doesn't open with any known key");
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", newKey, iv);
    const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]).toString("base64");
    await tx`UPDATE connector_credentials SET ciphertext = ${ciphertext},
      iv = ${iv.toString("base64")}, tag = ${cipher.getAuthTag().toString("base64")}
      WHERE id = ${row.id}`;
    changed += 1;
  }
  return changed;
}

async function main(): Promise<void> {
  loadRootEnv();
  const newSecret = process.env.MYOS_NEW_DATA_KEY ?? "";
  if (newSecret.length < 32) throw new Error("MYOS_NEW_DATA_KEY is missing or too short");
  const newKey = deriveDataKey(newSecret);
  // A blank line in .env reaches the app as an empty secret, not as "unset", so try both.
  const oldKeys = [DEFAULT_DATA_SECRET, ""].map(deriveDataKey);
  const newConnector = process.env.MYOS_NEW_CONNECTOR_SECRET ?? "";
  const url = parseServerEnv().DATABASE_URL;

  const rekey = async (databaseUrl: string, owner: boolean) => {
    const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
    try {
      return await sql.begin(async (tx) => ({
        fields: await rekeyFields(tx, oldKeys, newKey),
        tokens:
          owner && newConnector.length >= 32
            ? await rekeyConnectors(tx, connectorKey(newConnector))
            : 0,
      }));
    } finally {
      await sql.end();
    }
  };

  const sql = postgres(url, { max: 1, onnotice: () => {} });
  let members: { name: string }[] = [];
  try {
    const [table] = await sql`SELECT to_regclass('public.member_accounts') AS t`;
    if (table?.t) members = await sql`SELECT database_name AS name FROM member_accounts`;
  } finally {
    await sql.end();
  }
  for (const { name } of members) {
    if (isAccountDatabase(url, name)) await rekey(urlForDatabase(url, name), false);
  }
  const { fields, tokens } = await rekey(url, true);
  console.log(`[rekey] done: ${fields} text(s) and ${tokens} linked account(s) re-locked`);
}

main().catch((error: unknown) => {
  // The message names a table at most, never a value or a key.
  console.error("[rekey] FAILED, nothing kept:", error instanceof Error ? error.message : error);
  process.exit(1);
});
