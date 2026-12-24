import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  HeartPulse,
  ListChecks,
  Repeat,
  Timer,
  Wallet,
} from "lucide-react";
import { Button } from "@myos/ui";
import { APP_NAME, APP_TAGLINE } from "@myos/shared/constants";
import { clerkEnabled, getCurrentUser, googleAuthEnabled } from "@/server/identity";
import { landingPath } from "@/lib/identity/options";

export const dynamic = "force-dynamic";

/**
 * Public landing (Sprint 1.5; V2 aesthetic pass). Authenticated users are sent to
 * onboarding or their landing page; everyone else sees the entry point — a premium
 * Kinetic Obsidian hero over the ambient amber aurora. In local dev mode the owner is
 * always present, so this immediately forwards into the OS.
 */

/** The pillars the OS unifies — a real capability strip, not decoration. */
const PILLARS = [
  { icon: ListChecks, label: "Tasks", blurb: "Type it once and it lands on the right day." },
  { icon: Repeat, label: "Habits", blurb: "Tick them off and keep your streak going." },
  { icon: CalendarDays, label: "Calendar", blurb: "Your events next to what needs doing." },
  { icon: Timer, label: "Focus", blurb: "A simple timer for getting one thing done." },
  { icon: HeartPulse, label: "Health", blurb: "Water, sleep and energy in a couple of taps." },
  { icon: Wallet, label: "Money", blurb: "What you spend, budgets and savings." },
] as const;

/** What people see when the link is shared, e.g. on LinkedIn or WhatsApp. */
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const title = `${APP_NAME}: Daily Planner`;
  const description =
    "Tasks, habits, calendar, focus, health and money in one simple daily planner.";
  return {
    metadataBase: new URL(`${proto}://${host}`),
    title: { absolute: title },
    description,
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      title,
      description,
      url: "/",
      images: [{ url: "/og.png", width: 1200, height: 630, alt: "My OS showing today's tasks" }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
  };
}

export default async function LandingPage() {
  const identity = await getCurrentUser();
  if (identity) {
    redirect(
      identity.isOnboarded ? landingPath(identity.preferences.defaultLandingPage) : "/onboarding",
    );
  }

  return (
    <main className="bg-base text-fg relative flex min-h-dvh flex-col overflow-hidden">
      <div className="myos-aurora" aria-hidden />
      <div className="myos-grid-tex" aria-hidden />

      <div className="relative z-[1] mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-6 py-8">
        {/* Brand row */}
        <header className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="bg-accent size-2.5 rounded-full shadow-[0_0_16px_var(--accent-muted)]"
          />
          <span className="text-caption text-fg-muted uppercase tracking-[0.28em]">{APP_NAME}</span>
        </header>

        {/* Hero */}
        <section className="myos-stagger flex flex-1 flex-col items-center justify-center gap-7 py-16 text-center">
          <span className="border-border bg-surface/70 text-fg-muted inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 backdrop-blur-sm">
            <span aria-hidden className="bg-success size-1.5 rounded-full" />
            <span className="text-caption tracking-wide">Your whole life, one calm surface</span>
          </span>

          <h1 className="text-display-xl max-w-3xl text-balance tracking-tight sm:text-5xl">
            {APP_TAGLINE.replace(/\.$/, "")}
            <span className="text-accent">.</span>
          </h1>

          <p className="text-body-l text-fg-muted max-w-xl text-pretty">
            Tasks, habits, calendar, focus, health and money in one daily planner. Add something in
            a few words, tick it off with one tap.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {clerkEnabled() ? (
              <>
                <Button asChild size="lg">
                  <Link href="/sign-in">
                    Sign in
                    <ArrowRight size={16} aria-hidden />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="secondary">
                  <Link href="/sign-up">Create account</Link>
                </Button>
              </>
            ) : (
              <Button asChild size="lg">
                <Link href="/today">
                  {googleAuthEnabled() ? "Get started" : `Enter ${APP_NAME}`}
                  <ArrowRight size={16} aria-hidden />
                </Link>
              </Button>
            )}
          </div>
        </section>

        {/* Pillars — what's actually inside */}
        <section className="grid grid-cols-1 gap-3 pb-10 sm:grid-cols-2 lg:grid-cols-3">
          {PILLARS.map(({ icon: Icon, label, blurb }) => (
            <div
              key={label}
              className="myos-lift border-border bg-surface/60 shadow-e1 flex flex-col gap-2 rounded-2xl border p-4 backdrop-blur-sm"
            >
              <span className="bg-accent-muted border-accent-border text-accent-fg flex size-9 items-center justify-center rounded-xl border">
                <Icon size={18} aria-hidden />
              </span>
              <span className="text-body-s font-semibold">{label}</span>
              <span className="text-caption text-fg-subtle">{blurb}</span>
            </div>
          ))}
        </section>

        <footer className="text-body-s text-fg-subtle flex justify-center gap-5 pb-2">
          <Link href="/privacy-policy" className="hover:text-fg">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-fg">
            Terms
          </Link>
          <Link href="/delete-account" className="hover:text-fg">
            Delete account
          </Link>
        </footer>
      </div>
    </main>
  );
}
