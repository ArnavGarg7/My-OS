import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/** Services a person can add their own key for. */
export const KEY_NAMES = ["groq", "gemini", "openai", "anthropic"] as const;
export type KeyName = (typeof KEY_NAMES)[number];
export type Keys = Readonly<Partial<Record<KeyName, string>>>;

/** Whose request (or background job) is running right now. */
export interface AccountScope {
  /** "owner", or the member account's id. */
  readonly key: string;
  readonly owner: boolean;
  /** Their own saved keys. Left out for background jobs, which must not spend anyone's money. */
  readonly keys?: Keys;
}

const storage = new AsyncLocalStorage<AccountScope>();

export function runInScope<T>(scope: AccountScope, fn: () => T): T {
  return storage.run(scope, fn);
}

export function currentScope(): AccountScope | undefined {
  return storage.getStore();
}

/**
 * May this request use what the server itself was given (its keys, its weather location)? Only the owner's own requests may. Anything
 * running without a known account counts as "no", so a forgotten scope costs nothing.
 */
export function mayUseOwnerKeys(): boolean {
  return storage.getStore()?.owner === true;
}
