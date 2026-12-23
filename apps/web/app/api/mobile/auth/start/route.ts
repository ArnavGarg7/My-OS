import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { publicBaseUrl } from "@/server/connectors/oauth";

/**
 * Native-app sign-in start (Stage D). The app opens this in the SYSTEM browser (Google blocks OAuth in
 * a WebView). If a browser session already exists, jump straight to the handoff; otherwise send the user
 * to the normal sign-in page with the handoff as the post-login callback. The handoff mints the one-time
 * token and deep-links back into the app.
 */
export const dynamic = "force-dynamic";

const HANDOFF = "/api/mobile/auth/handoff";
/** base64url SHA-256 of the app's secret verifier. */
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

export async function GET(req: NextRequest): Promise<Response> {
  const challenge = new URL(req.url).searchParams.get("challenge") ?? "";
  if (!CHALLENGE.test(challenge))
    return new Response("Update the app to sign in.", { status: 400 });
  const handoff = `${HANDOFF}?challenge=${challenge}`;
  const session = await auth().catch(() => null);
  const base = publicBaseUrl(req);
  if (session?.user) {
    return NextResponse.redirect(new URL(handoff, base));
  }
  return NextResponse.redirect(
    new URL(`/sign-in?callbackUrl=${encodeURIComponent(handoff)}`, base),
  );
}
