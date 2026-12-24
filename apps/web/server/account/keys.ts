import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { eq } from "drizzle-orm";
import { providerCredentials } from "@myos/db/schema";
import { getEnv } from "../env";
import type { Account } from "./accounts";
import { currentScope, KEY_NAMES, type KeyName, type Keys } from "./scope";

/**
 * People's own API keys. Each is encrypted in its owner's database and only ever used for that person's
 * requests. Nothing here returns a key to the browser: the app shows the last four characters at most.
 */
export interface SavedKey {
  readonly name: KeyName;
  readonly hint: string;
}

export class KeysUnavailableError extends Error {}

let derived: { secret: string; key: Buffer } | null = null;

/** Needs a real secret from the server. Unlike other vaults there's no built-in one to fall back on. */
function sealingKey(): Buffer {
  const env = getEnv();
  const secret = env.MYOS_AI_CREDENTIALS_SECRET || env.AUTH_SECRET;
  if (!secret) throw new KeysUnavailableError("This server can't store keys yet.");
  if (derived?.secret !== secret)
    derived = { secret, key: scryptSync(secret, "myos-own-keys", 32) };
  return derived.key;
}

/** Ties a sealed key to one account and one service, so a copied row is useless anywhere else. */
const binding = (account: string, name: KeyName) => Buffer.from(`${account}:${name}`);

export function sealKey(account: string, name: KeyName, value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealingKey(), iv);
  cipher.setAAD(binding(account, name));
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return { ciphertext: body.toString("base64"), iv: iv.toString("base64") };
}

export function openKey(
  account: string,
  name: KeyName,
  sealed: { ciphertext: string; iv: string },
): string | null {
  try {
    const body = Buffer.from(sealed.ciphertext, "base64");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      sealingKey(),
      Buffer.from(sealed.iv, "base64"),
    );
    decipher.setAAD(binding(account, name));
    decipher.setAuthTag(body.subarray(-16));
    return Buffer.concat([decipher.update(body.subarray(0, -16)), decipher.final()]).toString(
      "utf8",
    );
  } catch {
    // The server's secret changed, or the row was tampered with: same as having no key.
    return null;
  }
}

interface Ring {
  readonly keys: Keys;
  readonly saved: SavedKey[];
}
const store = globalThis as unknown as { __myosKeyRings?: Map<string, Ring> };
const rings = () => (store.__myosKeyRings ??= new Map());

const isKeyName = (value: string): value is KeyName =>
  (KEY_NAMES as readonly string[]).includes(value);

async function ringFor(account: Account): Promise<Ring> {
  const cached = rings().get(account.key);
  if (cached) return cached;
  const rows = await account.handle.db.select().from(providerCredentials);
  const keys: Partial<Record<KeyName, string>> = {};
  const saved: SavedKey[] = [];
  for (const row of rows) {
    if (!isKeyName(row.provider)) continue;
    const value = openKey(account.key, row.provider, row);
    if (!value) continue;
    keys[row.provider] = value;
    saved.push({ name: row.provider, hint: row.hint });
  }
  const ring = { keys, saved };
  rings().set(account.key, ring);
  return ring;
}

export const loadKeys = async (account: Account): Promise<Keys> => (await ringFor(account)).keys;
export const savedKeys = async (account: Account): Promise<SavedKey[]> =>
  (await ringFor(account)).saved;

export async function saveKey(account: Account, name: KeyName, value: string): Promise<void> {
  const row = { provider: name, ...sealKey(account.key, name, value), hint: value.slice(-4) };
  await account.handle.db.transaction(async (tx) => {
    await tx.delete(providerCredentials).where(eq(providerCredentials.provider, name));
    await tx.insert(providerCredentials).values(row);
  });
  forgetKeys(account.key);
}

export async function removeKey(account: Account, name: KeyName): Promise<void> {
  await account.handle.db.delete(providerCredentials).where(eq(providerCredentials.provider, name));
  forgetKeys(account.key);
}

/** Drop the in-memory copy, after a change or when the account is deleted. */
export function forgetKeys(accountKey: string): void {
  rings().delete(accountKey);
}

/**
 * The keys this request may use. Everyone gets the ones they saved themselves. Only the owner also gets
 * the server's own keys; a request with no known account gets nothing.
 */
export function currentKeys(): Keys {
  const scope = currentScope();
  const own = scope?.keys ?? {};
  if (!scope?.owner) return own;
  const env = getEnv();
  const server: Record<KeyName, string | undefined> = {
    groq: env.GROQ_API_KEY,
    gemini: env.GEMINI_API_KEY,
    openai: env.OPENAI_API_KEY,
    anthropic: env.ANTHROPIC_API_KEY,
  };
  const all: Partial<Record<KeyName, string>> = {};
  for (const name of KEY_NAMES) {
    const value = own[name] || server[name];
    if (value) all[name] = value;
  }
  return all;
}
