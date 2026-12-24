import type { Identity } from "@/server/identity/types";
import { NAV_ITEMS, NAV_SECTIONS, resolveActive, type NavItem, type NavSection } from "./nav";

/**
 * Which pages each person sees. The owner sees everything, as always. Everybody else starts with the
 * everyday pages and can switch on more in Settings; a few pages are the owner's alone because they
 * need the owner's keys or are about running the server.
 */
export const START_PAGES = [
  "/today",
  "/tasks",
  "/habits",
  "/calendar",
  "/goals",
  "/journal",
  "/focus",
  "/health",
  "/finance",
];

/** Always there, under "More". */
const SYSTEM_PAGES = ["/settings", "/ai/settings", "/notifications", "/privacy"];

/** Linking outside accounts needs the owner's approved apps; the console is about running the server. */
const OWNER_PAGES = new Set(["/ai", "/connectors"]);

type Viewer = Pick<Identity, "role" | "preferences"> | null;

/** Where a page holds less for members than for the owner, so it needs its own description. */
const MEMBER_DESCRIPTIONS: Record<string, string> = {
  "/life": "Routines, workouts, body measurements and a vision board.",
};

/** Pages that can be switched on and off in Settings. */
export const OPTIONAL_PAGES: NavItem[] = NAV_ITEMS.filter(
  ({ href }) =>
    !START_PAGES.includes(href) && !SYSTEM_PAGES.includes(href) && !OWNER_PAGES.has(href),
).map((item) => ({ ...item, description: MEMBER_DESCRIPTIONS[item.href] ?? item.description }));

/** More switched-on pages than this get the owner's grouped menu instead of one long list. */
const SHORT_MENU_MAX = 8;

export const seesEverything = (viewer: Viewer) =>
  viewer?.role === "owner" && viewer.preferences.extraPages === null;

export interface VisibleNav {
  everyday: NavItem[];
  more: NavSection[];
  items: NavItem[];
  /** Few enough pages to list them all, with nothing tucked behind "More". */
  short: boolean;
}

const pick = (hrefs: readonly string[]) => NAV_ITEMS.filter((item) => hrefs.includes(item.href));

export function navFor(viewer: Viewer): VisibleNav {
  if (seesEverything(viewer)) {
    const [everyday, ...more] = NAV_SECTIONS;
    return { everyday: everyday?.items ?? [], more, items: NAV_ITEMS, short: false };
  }
  const extra = viewer?.preferences.extraPages ?? [];
  const chosen = OPTIONAL_PAGES.filter((item) => extra.includes(item.href));
  const everyday = pick(START_PAGES);
  const system = pick(SYSTEM_PAGES);
  const items = [...everyday, ...chosen, ...system];
  if (chosen.length > SHORT_MENU_MAX) {
    const rest = new Map([...chosen, ...system].map((item) => [item.href, item]));
    const more = NAV_SECTIONS.map((section) => ({
      ...section,
      items: section.items.flatMap((item) => rest.get(item.href) ?? []),
    })).filter((section) => section.items.length > 0);
    return { everyday, more, items, short: false };
  }
  return {
    everyday,
    more: [
      ...(chosen.length > 0
        ? [{ label: "Your pages", blurb: "Pages you switched on in Settings.", items: chosen }]
        : []),
      { label: "System", blurb: "Settings and reminders.", items: system },
    ],
    items,
    short: viewer !== null,
  };
}

/** Is this address one of the owner-only pages for this person? Pages merely switched off still open. */
export function isOffLimits(viewer: Viewer, pathname: string): boolean {
  if (!viewer || viewer.role === "owner") return false;
  const active = resolveActive(pathname);
  return active !== null && OWNER_PAGES.has(active.item.href);
}
