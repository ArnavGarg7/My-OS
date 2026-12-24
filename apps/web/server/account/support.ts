import "server-only";
import { ownerEmailAllowlist } from "@myos/shared/env";
import { getEnv } from "../env";

/** The address people can write to about the app or their data. */
export function supportEmail(): string | null {
  const env = getEnv();
  return env.MYOS_SUPPORT_EMAIL ?? ownerEmailAllowlist(env)[0] ?? null;
}
