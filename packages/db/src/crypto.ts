import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { customType } from "drizzle-orm/pg-core";

/**
 * Field-level encryption at rest (Stage C, Tier 1). AES-256-GCM with a key derived from
 * `MYOS_DATA_ENCRYPTION_KEY` (distinct from the credential-vault secrets). Applied via the
 * `encryptedText` Drizzle column type: values are sealed on write and opened on read, transparently,
 * so services/engines see plaintext and search (which filters in-memory over decrypted rows) still
 * works — while a stolen DB/backup holds only ciphertext.
 *
 * Reads are TOLERANT: a value without the `enc:v1:` marker is returned as-is. That lets existing
 * plaintext rows keep working before the one-time backfill, with no destructive migration.
 */

const PREFIX = "enc:v1:";

/** Used when no secret is set. It is public (this file is), so a real server must never rely on it. */
export const DEFAULT_DATA_SECRET = "myos-data-dev-key-offline-only";

// Derive the 32-byte key once (scrypt is deliberately slow — never per field).
let cachedKey: Buffer | null = null;
function key(): Buffer {
  if (!cachedKey) {
    cachedKey = deriveDataKey(process.env.MYOS_DATA_ENCRYPTION_KEY ?? DEFAULT_DATA_SECRET);
  }
  return cachedKey;
}

/** The key for a given secret. `key()` above is this for the secret the server runs with. */
export function deriveDataKey(secret: string): Buffer {
  return scryptSync(secret, "myos-data-vault", 32);
}

export function sealWith(dataKey: Buffer, plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", dataKey, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, ct]).toString("base64");
}

/** The plaintext, or null when this key doesn't open it. */
export function openWith(dataKey: Buffer, sealed: string): string | null {
  try {
    const raw = Buffer.from(sealed.slice(PREFIX.length), "base64");
    const decipher = createDecipheriv("aes-256-gcm", dataKey, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Seal a plaintext string → `enc:v1:<base64(iv|tag|ciphertext)>`. */
export function sealField(plaintext: string): string {
  return sealWith(key(), plaintext);
}

/** Open a sealed value. Non-`enc:v1:` (pre-migration plaintext) or undecryptable input is returned as-is. */
export function openField(value: string): string {
  if (!value.startsWith(PREFIX)) return value;
  return openWith(key(), value) ?? value;
}

/** True when a stored value is already sealed (used by the backfill to skip encrypted rows). */
export function isSealed(value: string): boolean {
  return value.startsWith(PREFIX);
}

/**
 * A `text` column that is transparently encrypted at rest. Swap `text("body")` → `encryptedText("body")`
 * to encrypt a private free-text field with ZERO schema migration (the underlying column stays `text`)
 * and no service changes. Null is passed through untouched.
 */
export const encryptedText = customType<{ data: string; driverData: string }>({
  dataType() {
    return "text";
  },
  toDriver(value) {
    return value == null ? value : sealField(value);
  },
  fromDriver(value) {
    return value == null ? value : openField(value);
  },
});
