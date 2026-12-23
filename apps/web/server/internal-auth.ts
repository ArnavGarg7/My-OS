import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { getEnv } from "./env";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Gate for `/api/internal/*` (called by the worker, never by a browser). The login middleware lets
 * these paths through because the worker has no session; this shared secret is what protects them.
 * Returns the refusal, or null when the caller is allowed.
 */
export function internalAuth(req: Request): Response | null {
  const secret = getEnv().MYOS_INTERNAL_SECRET;
  if (!secret) {
    return Response.json(
      { status: "disabled", reason: "MYOS_INTERNAL_SECRET not configured" },
      { status: 503 },
    );
  }
  const given = req.headers.get("x-internal-secret") ?? "";
  if (!timingSafeEqual(digest(given), digest(secret))) {
    return Response.json({ status: "unauthorized" }, { status: 401 });
  }
  return null;
}
