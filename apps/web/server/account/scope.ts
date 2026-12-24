import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/** Whose request (or background job) is running right now. */
export interface AccountScope {
  /** "owner", or the member account's id. */
  readonly key: string;
  readonly owner: boolean;
}

const storage = new AsyncLocalStorage<AccountScope>();

export function runInScope<T>(scope: AccountScope, fn: () => T): T {
  return storage.run(scope, fn);
}

export function currentScope(): AccountScope | undefined {
  return storage.getStore();
}

/**
 * May this request spend the owner's keys (AI, weather)? Only the owner's own requests may. Anything
 * running without a known account counts as "no", so a forgotten scope costs nothing.
 */
export function mayUseOwnerKeys(): boolean {
  return storage.getStore()?.owner === true;
}
