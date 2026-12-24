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
const SYSTEM_PAGES = ["/settings", "/notifications", "/privacy"];

const OWNER_PAGES = new Set([
  "/ai",
  "/ai/settings",
  "/adaptation",
  "/autopilot",
  "/chief",
  "/collaboration",
  "/command-center",
  "/connectors",
  "/orchestration",
  "/prediction",
  "/signals",
  "/vault",
]);

type Viewer = Pick<Identity, "role" | "preferences"> | null;

/** Pages that can be switched on and off in Settings. */
export const OPTIONAL_PAGES: NavItem[] = NAV_ITEMS.filter(
  ({ href }) =>
    !START_PAGES.includes(href) && !SYSTEM_PAGES.includes(href) && !OWNER_PAGES.has(href),
);

export const seesEverything = (viewer: Viewer) =>
  viewer?.role === "owner" && viewer.preferences.extraPages === null;

export interface VisibleNav {
  everyday: NavItem[];
  more: NavSection[];
  items: NavItem[];
}

const pick = (hrefs: readonly string[]) => NAV_ITEMS.filter((item) => hrefs.includes(item.href));

export function navFor(viewer: Viewer): VisibleNav {
  if (seesEverything(viewer)) {
    const [everyday, ...more] = NAV_SECTIONS;
    return { everyday: everyday?.items ?? [], more, items: NAV_ITEMS };
  }
  const extra = viewer?.preferences.extraPages ?? [];
  const chosen = OPTIONAL_PAGES.filter((item) => extra.includes(item.href));
  const everyday = pick(START_PAGES);
  const system = pick(SYSTEM_PAGES);
  return {
    everyday,
    more: [
      ...(chosen.length > 0
        ? [{ label: "Your pages", blurb: "Pages you switched on in Settings.", items: chosen }]
        : []),
      { label: "System", blurb: "Settings and reminders.", items: system },
    ],
    items: [...everyday, ...chosen, ...system],
  };
}

/** Is this address one of the owner-only pages for this person? Pages merely switched off still open. */
export function isOffLimits(viewer: Viewer, pathname: string): boolean {
  if (!viewer || viewer.role === "owner") return false;
  if (pathname.startsWith("/today/briefing")) return true;
  const active = resolveActive(pathname);
  return active !== null && OWNER_PAGES.has(active.item.href);
}
