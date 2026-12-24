"use client";

import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "next-auth/react";
import { clearDeviceData } from "@/lib/offline/idb";
import { isNativeApp } from "@/lib/platform/native/capacitor";
import { PUSH_TOKEN_KEY } from "@/lib/platform/native/push-token";
import { IdentityProvider } from "./context";

/**
 * Google (Auth.js) implementation of the identity bridge — the analogue of `clerk-bridge`. The only
 * client module that calls an Auth.js hook. Supplies `signOut` to the backend-agnostic IdentityProvider.
 *
 * In the native app the session is the `myos_mobile_session` cookie (not a NextAuth session), so sign-out
 * must clear THAT cookie via the mobile endpoint, then return to the public landing. Web/PWA uses the
 * normal Auth.js sign-out.
 */
export function GoogleIdentityBridge({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const doSignOut = async () => {
    // Clear memory first so the cache writer has nothing left to save back.
    queryClient.clear();
    await clearDeviceData();
    if (isNativeApp()) {
      try {
        const pushToken = window.localStorage.getItem(PUSH_TOKEN_KEY);
        await fetch("/api/mobile/auth/signout", {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ pushToken }),
        });
        window.localStorage.removeItem(PUSH_TOKEN_KEY);
      } catch {
        // ignore — still navigate away below
      }
      window.location.assign("/");
      return;
    }
    // Someone who came in with an access code has the app's cookie even in a browser.
    await fetch("/api/mobile/auth/signout", { method: "POST", credentials: "include" }).catch(
      () => undefined,
    );
    await signOut({ callbackUrl: "/" });
  };

  return <IdentityProvider signOut={doSignOut}>{children}</IdentityProvider>;
}
