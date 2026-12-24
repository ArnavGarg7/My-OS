import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, eq, gt } from "drizzle-orm";
import {
  accountDatabaseName,
  createDb,
  isAccountDatabase,
  templateDatabaseName,
  urlForDatabase,
  type DbHandle,
} from "@myos/db";
import { memberAccounts, mobileAuthTokens } from "@myos/db/schema";
import { isGoogleAuthConfigured, isOpenSignup, ownerEmailAllowlist } from "@myos/shared/env";
import { getDb } from "../db";
import { getEnv } from "../env";
import { ensureUser, updatePreferences } from "../identity/repository";
import { forgetKeys } from "./keys";
import type { AccountScope } from "./scope";

/**
 * Accounts: which database belongs to whom. The owner keeps the main database exactly as it was; every
 * other person has one of their own. All other code just receives a `db` and never needs to know.
 */
export interface Account extends AccountScope {
  readonly email: string | null;
  readonly handle: DbHandle;
}

export type SignUpResult = "ready" | "full" | "closed";

const HOUR = 60 * 60 * 1000;
/** Background jobs skip people who haven't opened the app for this long. */
const DORMANT_MS = 30 * 24 * HOUR;

interface Known {
  readonly id: string;
  readonly databaseName: string;
  seenAt: number;
}
interface State {
  readonly known: Map<string, Known>;
  readonly pools: Map<string, DbHandle>;
  /** Sign-ups run one at a time: Postgres copies a template for one caller at once. */
  queue: Promise<unknown>;
}
// Kept on globalThis so a dev hot reload doesn't leak connections.
const store = globalThis as unknown as { __myosAccounts?: State };
const state = (): State =>
  (store.__myosAccounts ??= { known: new Map(), pools: new Map(), queue: Promise.resolve() });

function ownerAccount(email: string | null): Account {
  return { key: "owner", owner: true, email, handle: getDb() };
}

/** With any sign-in other than Google there is only ever the owner. */
export function isOwner(signInId: string): boolean {
  const env = getEnv();
  if (!isGoogleAuthConfigured(env)) return true;
  return ownerEmailAllowlist(env).includes(signInId.toLowerCase());
}

function open(databaseName: string): DbHandle {
  const { pools } = state();
  let handle = pools.get(databaseName);
  if (!handle) {
    const url = getEnv().DATABASE_URL;
    if (!isAccountDatabase(url, databaseName)) throw new Error("Not an account database");
    // Few connections, closed soon after use: many accounts share one small Postgres.
    handle = createDb(urlForDatabase(url, databaseName), { max: 3, idleTimeout: 20 });
    pools.set(databaseName, handle);
  }
  return handle;
}

const toAccount = (email: string, known: Known): Account => ({
  key: known.id,
  owner: false,
  email,
  handle: open(known.databaseName),
});

/** The account for a signed-in person, or null when they have none. Never creates one. */
export async function findAccount(signInId: string): Promise<Account | null> {
  const email = signInId.toLowerCase();
  if (isOwner(email)) return ownerAccount(email);

  const { known } = state();
  let hit = known.get(email);
  if (!hit) {
    const [row] = await getDb()
      .db.select()
      .from(memberAccounts)
      .where(eq(memberAccounts.email, email))
      .limit(1);
    if (!row) return null;
    hit = { id: row.id, databaseName: row.databaseName, seenAt: row.lastSeenAt.getTime() };
    known.set(email, hit);
  }
  if (Date.now() - hit.seenAt > HOUR) {
    hit.seenAt = Date.now();
    await getDb()
      .db.update(memberAccounts)
      .set({ lastSeenAt: new Date() })
      .where(eq(memberAccounts.id, hit.id));
  }
  return toAccount(email, hit);
}

function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const s = state();
  const run = s.queue.then(job, job);
  s.queue = run.catch(() => undefined);
  return run;
}

/**
 * Called when someone finishes signing in: make sure they have an account. This is the only place
 * accounts are created, so an old session left open after "Delete my account" can't bring it back.
 * `invited` lets the Play review account in without counting against the limit.
 */
export async function signUp(signInId: string, invited = false): Promise<SignUpResult> {
  const email = signInId.toLowerCase();
  if (await findAccount(email)) return "ready";
  const env = getEnv();
  if (!invited && !isOpenSignup(env)) return "closed";

  return inTurn(async () => {
    if (await findAccount(email)) return "ready";
    const { db, sql } = getDb();
    if (!invited) {
      const [total] = await db.select({ n: count() }).from(memberAccounts);
      if ((total?.n ?? 0) >= env.MYOS_MAX_ACCOUNTS) return "full";
    }

    const id = randomUUID();
    const databaseName = accountDatabaseName(env.DATABASE_URL, id);
    const template = templateDatabaseName(env.DATABASE_URL);
    await sql`CREATE DATABASE ${sql(databaseName)} TEMPLATE ${sql(template)}`;
    try {
      const handle = open(databaseName);
      const user = await ensureUser(handle.db, email);
      // New people start with the everyday pages and switch on more when they want them.
      await updatePreferences(handle.db, user.id, { extraPages: [] });
      await db.insert(memberAccounts).values({ id, email, databaseName });
    } catch (error) {
      await dropDatabase(databaseName).catch(() => undefined);
      throw error;
    }
    return "ready";
  });
}

async function dropDatabase(databaseName: string): Promise<void> {
  if (!isAccountDatabase(getEnv().DATABASE_URL, databaseName)) {
    throw new Error("Refusing to drop a database that isn't an account's");
  }
  const { pools } = state();
  await pools
    .get(databaseName)
    ?.close()
    .catch(() => undefined);
  pools.delete(databaseName);
  const { sql } = getDb();
  await sql`DROP DATABASE IF EXISTS ${sql(databaseName)} WITH (FORCE)`;
}

/** Delete a member's account and everything in it, now and for good. The owner's can't be deleted. */
export async function deleteAccount(account: Account): Promise<void> {
  if (account.owner || !account.email) throw new Error("The owner's account can't be deleted here");
  const email = account.email;
  const { db } = getDb();
  await inTurn(async () => {
    const [row] = await db.select().from(memberAccounts).where(eq(memberAccounts.email, email));
    if (!row) return;
    await dropDatabase(row.databaseName);
    await db.delete(mobileAuthTokens).where(eq(mobileAuthTokens.email, email));
    await db.delete(memberAccounts).where(eq(memberAccounts.id, row.id));
    state().known.delete(email);
    forgetKeys(row.id);
  });
}

/** Every account background jobs should visit: the owner first, then people active lately. */
export async function activeAccounts(now = new Date()): Promise<Account[]> {
  const rows = await getDb()
    .db.select()
    .from(memberAccounts)
    .where(and(gt(memberAccounts.lastSeenAt, new Date(now.getTime() - DORMANT_MS))))
    .orderBy(asc(memberAccounts.createdAt));
  return [
    ownerAccount(null),
    ...rows.map((r) =>
      toAccount(r.email, {
        id: r.id,
        databaseName: r.databaseName,
        seenAt: r.lastSeenAt.getTime(),
      }),
    ),
  ];
}
