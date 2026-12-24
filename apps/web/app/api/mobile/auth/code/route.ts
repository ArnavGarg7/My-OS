import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { signUp } from "@/server/account";
import { getEnv } from "@/server/env";
import {
  MOBILE_SESSION_COOKIE,
  MOBILE_SESSION_TTL_MS,
  signMobileSession,
} from "@/lib/auth/mobile-session";

/**
 * Sign-in for the Google Play review team. They can't use a Google account of ours, so the store form
 * gives them a code instead (`MYOS_REVIEW_CODE`). It opens one ordinary member account with its own
 * empty database: never the owner's, and no more powerful than anyone else's. Off when no code is set.
 */
export const dynamic = "force-dynamic";

const REVIEW_ID = "play-review@myos.invalid";
const WINDOW_MS = 10 * 60 * 1000;
const MAX_TRIES = 10;
let tries = { since: 0, count: 0 };

const digest = (value: string) => createHash("sha256").update(value).digest();

export async function POST(req: NextRequest): Promise<Response> {
  const env = getEnv();
  if (!env.MYOS_REVIEW_CODE || !env.AUTH_SECRET) {
    return NextResponse.json({ ok: false, error: "off" }, { status: 404 });
  }

  const now = Date.now();
  if (now - tries.since > WINDOW_MS) tries = { since: now, count: 0 };
  if (tries.count >= MAX_TRIES) {
    return NextResponse.json({ ok: false, error: "too_many" }, { status: 429 });
  }

  const { code } = (await req.json().catch(() => ({}))) as { code?: unknown };
  const given = typeof code === "string" ? code.trim() : "";
  if (!timingSafeEqual(digest(given), digest(env.MYOS_REVIEW_CODE))) {
    tries.count += 1;
    return NextResponse.json({ ok: false, error: "wrong" }, { status: 401 });
  }

  await signUp(REVIEW_ID, true);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(MOBILE_SESSION_COOKIE, await signMobileSession(REVIEW_ID, env.AUTH_SECRET), {
    httpOnly: true,
    secure:
      req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(MOBILE_SESSION_TTL_MS / 1000),
  });
  return res;
}
