import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { pushDevices } from "@myos/db/schema";
import { getSession } from "@/server/identity";
import { MOBILE_SESSION_COOKIE } from "@/lib/auth/mobile-session";

/**
 * Native-app sign-out (Stage D). Clears the httpOnly `myos_mobile_session` cookie so the WebView is no
 * longer authenticated. Called from inside the app; the app then navigates to the public landing. The
 * browser/PWA path continues to use NextAuth's own sign-out (this cookie only exists in the native app).
 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  // Stop sending this account's reminders to a phone that has signed out of it.
  const { pushToken } = (await req.json().catch(() => ({}))) as { pushToken?: unknown };
  if (typeof pushToken === "string" && pushToken) {
    const session = await getSession().catch(() => null);
    await session?.account.handle.db
      .delete(pushDevices)
      .where(eq(pushDevices.token, pushToken))
      .catch(() => undefined);
  }

  const secure =
    req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:";
  const res = NextResponse.json({ ok: true });
  res.cookies.set(MOBILE_SESSION_COOKIE, "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
