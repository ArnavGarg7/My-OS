"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SignIn, SignUp } from "@clerk/nextjs";
import { signIn } from "next-auth/react";
import { Button, Card, Field, Input, Text } from "@myos/ui";
import { isNativeApp } from "@/lib/platform/native/capacitor";
import { startNativeGoogleSignIn } from "@/lib/platform/native/native-auth";
import { clerkConfigured, googleAuthConfigured } from "./config";

/**
 * Auth surface widgets. Render the active backend's sign-in UI — Clerk's hosted components, an Auth.js
 * "Continue with Google" button, or a dev notice in local single-owner mode. Isolating each backend's
 * sign-in call here keeps pages backend-free.
 */

function DevAuthNotice({ verb }: { verb: string }) {
  return (
    <Card className="w-full max-w-sm p-6 text-center">
      <Text asChild variant="heading-s" className="mb-1">
        <h1>Authentication not configured</h1>
      </Text>
      <Text asChild variant="body-s" className="text-fg-subtle mb-4">
        <p>
          My OS is running in local single-owner mode, so there is no {verb} step. Configure Google
          sign-in (or Clerk) to enable authenticated access.
        </p>
      </Text>
      <Button asChild className="w-full">
        <Link href="/today">Continue to My OS</Link>
      </Button>
    </Card>
  );
}

const ERRORS: Record<string, string> = {
  full: "My OS isn't taking new people right now. Please try again another day.",
  closed: "This My OS isn't open to new accounts yet.",
  AccessDenied: "That Google account can't sign in here.",
};

/** For the Google Play review team, who sign in with a code instead of a Google account. */
function AccessCode({ next }: { next: string }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => setOpen(true)}>
        I have an access code
      </Button>
    );
  }
  return (
    <form
      className="mt-4 flex flex-col gap-3 text-left"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        void fetch("/api/mobile/auth/code", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code }),
        })
          .then((res) => {
            if (res.ok) return window.location.assign(next);
            setError(
              res.status === 429 ? "Too many tries. Wait 10 minutes." : "That code didn't work.",
            );
            setBusy(false);
          })
          .catch(() => {
            setError("Couldn't connect. Try again.");
            setBusy(false);
          });
      }}
    >
      <Field label="Access code" {...(error ? { error } : {})}>
        <Input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
      </Field>
      <Button type="submit" variant="secondary" loading={busy} disabled={!code.trim()}>
        Continue
      </Button>
    </form>
  );
}

function GoogleSignIn({ accessCode = false }: { accessCode?: boolean }) {
  const params = useSearchParams();
  // Honour a same-origin callbackUrl (the native app routes sign-in through /api/mobile/auth/handoff);
  // default to /home. Auth.js already restricts the callback to the same origin.
  const raw = params.get("callbackUrl");
  const callbackUrl = raw && /^\/(?![/\\])/.test(raw) ? raw : "/today";
  const problem = params.get("error");

  // In the native Capacitor shell, Google blocks in-WebView OAuth — route sign-in through the system
  // browser + deep-link handoff instead. On the web, use Auth.js directly.
  const onClick = () => {
    if (isNativeApp()) {
      void startNativeGoogleSignIn();
    } else {
      void signIn("google", { callbackUrl });
    }
  };

  return (
    <Card className="w-full max-w-sm p-6 text-center">
      <Text asChild variant="heading-s" className="mb-1">
        <h1>Welcome to My OS</h1>
      </Text>
      <Text asChild variant="body-s" className="text-fg-subtle mb-5">
        <p>Sign in with your Google account to continue. New here? The same button signs you up.</p>
      </Text>
      {problem ? (
        <Text asChild variant="body-s" tone="danger" className="mb-4">
          <p role="alert">{ERRORS[problem] ?? "Sign-in didn't work. Please try again."}</p>
        </Text>
      ) : null}
      <Button className="w-full" onClick={onClick}>
        Continue with Google
      </Button>
      {accessCode ? <AccessCode next={callbackUrl} /> : null}
      <Text asChild variant="caption" tone="subtle" className="mt-4">
        <p>
          By continuing you agree to the{" "}
          <Link href="/terms" className="underline">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy-policy" className="underline">
            privacy policy
          </Link>
          .
        </p>
      </Text>
    </Card>
  );
}

export function AuthSignIn({ accessCode = false }: { accessCode?: boolean }) {
  if (clerkConfigured) return <SignIn />;
  // GoogleSignIn reads useSearchParams — wrap in Suspense so the page still prerenders.
  if (googleAuthConfigured)
    return (
      <Suspense fallback={null}>
        <GoogleSignIn accessCode={accessCode} />
      </Suspense>
    );
  return <DevAuthNotice verb="sign-in" />;
}

export function AuthSignUp() {
  if (clerkConfigured) return <SignUp />;
  // With Google there is no separate sign-up: the same button does both.
  if (googleAuthConfigured)
    return (
      <Suspense fallback={null}>
        <GoogleSignIn />
      </Suspense>
    );
  return <DevAuthNotice verb="sign-up" />;
}
