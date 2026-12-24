import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

/**
 * Full Auth.js instance (Node runtime): the edge-safe {@link authConfig} plus the token callbacks that
 * capture the Google grant. The Google access/refresh tokens are stashed on the (encrypted) JWT so the
 * Google connector can be seeded from the same sign-in consent — see the Google-auth stage charter.
 *
 * This is the single server seam for the Google backend, mirroring `server/identity/clerk.ts`. Feature
 * code never imports it directly; it goes through `server/identity/provider.ts` → IdentityService.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    /** After the "who may sign in" check, make sure the person has an account to land in. */
    async signIn(params) {
      if (!authConfig.callbacks.signIn(params)) return false;
      const email = params.profile?.email;
      if (!email) return false;
      const { signUp } = await import("@/server/account");
      const result = await signUp(email);
      return result === "ready" ? true : `/sign-in?error=${result}`;
    },
    jwt({ token, account }) {
      // `account` is present only on the initial sign-in; persist the grant for connector seeding.
      // Standard claims (email/name/picture) are populated by Auth.js from the Google profile itself.
      if (account) {
        token.googleAccessToken = account.access_token;
        token.googleRefreshToken = account.refresh_token;
        token.googleExpiresAt = account.expires_at;
        token.googleScope = account.scope;
        if (account.providerAccountId) {
          token.sub = account.providerAccountId;
        }
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
  events: {
    /**
     * Auto-connect the Google connector from the sign-in grant (Part B). Dynamically imported so the
     * connectors graph never loads on the identity hot-path (this event fires only at sign-in, Node-side).
     */
    async signIn({ account, profile }) {
      if (account?.provider !== "google" || !account.access_token) return;
      // Connectors are the owner's alone; a member's grant must never land in the owner's database.
      const { isOwner } = await import("@/server/account");
      if (!profile?.email || !isOwner(profile.email)) return;
      const { seedGoogleConnectorsFromGrant } = await import("@/server/identity/connector-seed");
      await seedGoogleConnectorsFromGrant({
        accessToken: account.access_token,
        refreshToken: account.refresh_token ?? null,
        expiresAt: account.expires_at ? new Date(account.expires_at * 1000).toISOString() : null,
        scope: account.scope ?? null,
      }).catch(() => {});
    },
  },
});
