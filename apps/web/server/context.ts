import type { FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch";
import { getSession, type Session } from "./identity";

/**
 * Per-request tRPC context (04 §5). Only a memoized session resolver: there is deliberately no `db`
 * here, because which database to use depends on who is asking. `protectedProcedure` adds the one that
 * belongs to the signed-in person.
 */
export function createContext(_opts?: FetchCreateContextFnOptions) {
  let session: Promise<Session | null> | undefined;
  const resolve = () => (session ??= getSession());
  return {
    getSession: resolve,
    getIdentity: async () => (await resolve())?.identity ?? null,
  };
}

export type Context = ReturnType<typeof createContext>;
