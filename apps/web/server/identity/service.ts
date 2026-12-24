import "server-only";
import { redirect } from "next/navigation";
import type { UserPreferencesRow } from "@myos/db/schema";
import { findAccount, loadKeys, type Account } from "../account";
import { externalAuthEnabled, isProduction, signInUrl, singleOwnerMode } from "./config";
import { getProviderIdentity, getProviderUserId } from "./provider";
import * as repo from "./repository";
import type { OnboardingInput, PreferencesUpdate, ProfileUpdate } from "./schemas";
import type { Identity, ProviderIdentity, UserPreferences, UserRole } from "./types";

/**
 * IdentityService — the app's single doorway to "who is using My OS" (Sprint 1.5).
 *
 * Implemented with Clerk today, but every consumer (tRPC, RSC pages, the shell)
 * depends only on this module and its DTOs. Replacing Clerk means reimplementing
 * `resolveProvider` + the client `signOut`; nothing else moves.
 *
 * The DB (`user_preferences`) is authoritative for everything the app shows;
 * Clerk supplies only email / avatar / last-login.
 */

const DEV_OWNER_CLERK_ID = "dev-owner";

interface ResolvedProvider {
  clerkId: string;
  provider: ProviderIdentity;
}

/** Resolve the current request's provider identity, or null if unauthenticated. */
async function resolveProvider(): Promise<ResolvedProvider | null> {
  if (externalAuthEnabled()) {
    const clerkId = await getProviderUserId();
    if (!clerkId) return null;
    const provider = (await getProviderIdentity()) ?? {
      email: null,
      avatarUrl: null,
      emailVerified: false,
      lastLoginAt: null,
    };
    return { clerkId, provider };
  }

  // Local single-owner mode. Refused in production by default so an instance is never accidentally
  // exposed unauthenticated — UNLESS `MYOS_SINGLE_OWNER=true` opts in behind an external gate
  // (e.g. Cloudflare Access restricting the origin to the owner). See config.singleOwnerMode.
  if (isProduction() && !singleOwnerMode()) return null;
  return {
    clerkId: DEV_OWNER_CLERK_ID,
    provider: {
      email: "owner@localhost",
      avatarUrl: null,
      emailVerified: true,
      lastLoginAt: null,
    },
  };
}

function toPreferences(row: UserPreferencesRow): UserPreferences {
  return {
    displayName: row.displayName,
    timezone: row.timezone,
    locale: row.locale,
    language: row.language,
    preferredCurrency: row.preferredCurrency,
    preferredDateFormat: row.preferredDateFormat,
    preferredTimeFormat: row.preferredTimeFormat,
    theme: row.theme,
    compactMode: row.compactMode,
    reducedMotion: row.reducedMotion,
    sidebarCollapsed: row.sidebarCollapsed,
    sidebarWidth: row.sidebarWidth,
    defaultLandingPage: row.defaultLandingPage,
    defaultFocusDuration: row.defaultFocusDuration,
    preferredStartOfDay: row.preferredStartOfDay,
    preferredEndOfDay: row.preferredEndOfDay,
    notificationSoundEnabled: row.notificationSoundEnabled,
    desktopNotificationsEnabled: row.desktopNotificationsEnabled,
    mobileNotificationsEnabled: row.mobileNotificationsEnabled,
    autoLaunchMorningBriefing: row.autoLaunchMorningBriefing,
    extraPages: row.extraPages,
  };
}

function toIdentity(
  params: { id: string; role: UserRole; createdAt: Date },
  row: UserPreferencesRow,
  provider: ProviderIdentity,
  hasAi: boolean,
): Identity {
  return {
    id: params.id,
    role: params.role,
    email: provider.email,
    avatarUrl: provider.avatarUrl,
    emailVerified: provider.emailVerified,
    lastLoginAt: provider.lastLoginAt,
    createdAt: params.createdAt.toISOString(),
    isOnboarded: row.onboardedAt !== null,
    hasAi,
    preferences: toPreferences(row),
  };
}

/** A signed-in person together with the account (and so the database) that is theirs. */
export interface Session {
  readonly identity: Identity;
  readonly account: Account;
}

/** The current person and their account, or null when signed out or when they have no account. */
export async function getSession(): Promise<Session | null> {
  const resolved = await resolveProvider();
  if (!resolved) return null;
  const account = await findAccount(resolved.clerkId);
  if (!account) return null;

  const { db } = account.handle;
  const user = await repo.ensureUser(db, resolved.clerkId);
  const prefs = await repo.getPreferences(db, user.id);
  const role: UserRole = account.owner ? "owner" : "member";
  const hasAi = account.owner || Object.keys(await loadKeys(account)).length > 0;
  return { identity: toIdentity({ ...user, role }, prefs, resolved.provider, hasAi), account };
}

/** Like {@link getSession}, but sends a signed-out person to the sign-in page. */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(signInUrl());
  return session;
}

/** The current user, or null if unauthenticated. */
export async function getCurrentUser(): Promise<Identity | null> {
  return (await getSession())?.identity ?? null;
}

/** Like {@link getCurrentUser} but redirects to sign-in when unauthenticated. */
export async function requireUser(): Promise<Identity> {
  return (await requireSession()).identity;
}

export async function getPreferences(): Promise<UserPreferences> {
  const identity = await requireUser();
  return identity.preferences;
}

export async function updateProfile(update: ProfileUpdate): Promise<Identity> {
  const { identity, account } = await requireSession();
  const { db } = account.handle;
  await repo.updatePreferences(db, identity.id, update);
  const refreshed = await getCurrentUser();
  if (!refreshed) throw new Error("Identity vanished during update");
  return refreshed;
}

export async function updatePreferences(update: PreferencesUpdate): Promise<UserPreferences> {
  const { identity, account } = await requireSession();
  const { db } = account.handle;
  const row = await repo.updatePreferences(db, identity.id, update);
  return toPreferences(row);
}

export async function completeOnboarding(input: OnboardingInput): Promise<Identity> {
  const { identity, account } = await requireSession();
  const { db } = account.handle;
  await repo.updatePreferences(db, identity.id, {
    displayName: input.displayName,
    timezone: input.timezone,
    theme: input.theme,
    preferredStartOfDay: input.preferredStartOfDay,
    preferredEndOfDay: input.preferredEndOfDay,
    onboardedAt: new Date(),
  });
  const refreshed = await getCurrentUser();
  if (!refreshed) throw new Error("Identity vanished during onboarding");
  return refreshed;
}
