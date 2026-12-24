import {
  BarChart3,
  BookOpen,
  Boxes,
  LayoutDashboard,
  CalendarClock,
  FolderKanban,
  GraduationCap,
  CalendarDays,
  HeartPulse,
  Inbox,
  ListChecks,
  KeyRound,
  Settings,
  ShieldCheck,
  Bell,
  Sun,
  Target,
  Timer,
  Wallet,
  Brain,
  Activity,
  Zap,
  Compass,
  Bot,
  Repeat,
  Plug,
  type LucideIcon,
} from "lucide-react";

/**
 * Navigation model for the OS shell (Sprint 1.3; reorganised for V2 Stage 1).
 * Single source of truth for the sidebar sections, routes, per-page
 * icons/descriptions and the Command Center (⌘K) list. No business logic.
 *
 * EVERYDAY is the whole app for most days: six places, always visible, the same ones on the phone's
 * bottom bar. Everything else keeps its route but sits behind "More", so a new screen should only join
 * Everyday if it earns a daily visit.
 */
export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
}

export interface NavSection {
  label: string;
  /** One line on what this section is for — shown on the section header. */
  blurb: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: "Everyday",
    blurb: "What you use every day.",
    items: [
      {
        label: "Today",
        href: "/today",
        icon: Sun,
        description: "Your day: what to do, habits, water and energy.",
      },
      {
        label: "Tasks",
        href: "/tasks",
        icon: ListChecks,
        description: "Everything you need to do.",
      },
      {
        label: "Habits",
        href: "/habits",
        icon: Repeat,
        description: "Tick off your habits and keep streaks going.",
      },
      {
        label: "Calendar",
        href: "/calendar",
        icon: CalendarDays,
        description: "Your events and schedule.",
      },
      {
        label: "Goals",
        href: "/goals",
        icon: Target,
        description: "What you're working towards.",
      },
      {
        label: "Journal",
        href: "/journal",
        icon: BookOpen,
        description: "Write about your day.",
      },
    ],
  },
  {
    label: "Plan",
    blurb: "Bigger work and planning tools.",
    items: [
      {
        label: "Focus",
        href: "/focus",
        icon: Timer,
        description: "A timer for deep work.",
      },
      {
        label: "Planner",
        href: "/planner",
        icon: CalendarClock,
        description: "Lay out today, and get tomorrow ready.",
      },
      {
        label: "Inbox",
        href: "/inbox",
        icon: Inbox,
        description: "Things you saved to sort out later.",
      },
      {
        label: "Projects",
        href: "/projects",
        icon: FolderKanban,
        description: "Bigger work with several parts.",
      },
      {
        label: "College",
        href: "/college",
        icon: GraduationCap,
        description: "Courses, assignments, exams and internships.",
      },
      {
        label: "Automation",
        href: "/automation",
        icon: Zap,
        description: "Rules that run on their own.",
      },
    ],
  },
  {
    label: "Life",
    blurb: "Health, money, notes and the rest.",
    items: [
      {
        label: "Health",
        href: "/health",
        icon: HeartPulse,
        description: "Sleep, water, food and workouts.",
      },
      {
        label: "Finance",
        href: "/finance",
        icon: Wallet,
        description: "Spending, budgets, and savings.",
      },
      {
        label: "Knowledge",
        href: "/knowledge",
        icon: Brain,
        description: "Notes, books, courses and flashcards.",
      },
      {
        label: "Routines & care",
        href: "/life",
        icon: Activity,
        description: "Routines, workouts, medicines and appointments.",
      },
      {
        label: "Resources",
        href: "/resources",
        icon: Boxes,
        description: "Documents, assets, investments and people.",
      },
    ],
  },
  {
    label: "Insights",
    blurb: "What the app notices about how things are going.",
    items: [
      {
        label: "Chief of Staff",
        href: "/chief",
        icon: Compass,
        description: "What to do next, and why.",
      },
      {
        label: "Analytics",
        href: "/analytics",
        icon: BarChart3,
        description: "Charts and a timeline of what you've got done.",
      },
      {
        label: "Life balance",
        href: "/dashboard",
        icon: LayoutDashboard,
        description: "How each part of life is going.",
      },
    ],
  },
  {
    label: "System",
    blurb: "Settings and connections.",
    items: [
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        description: "Preferences, data, and account.",
      },
      {
        label: "Notifications",
        href: "/notifications",
        icon: Bell,
        description: "Every reminder in one place.",
      },
      {
        label: "Connectors",
        href: "/connectors",
        icon: Plug,
        description: "Link Google, GitHub and other services.",
      },
      {
        label: "AI Settings",
        href: "/ai/settings",
        icon: Bot,
        description: "Which AI answers you, and what it can see.",
      },
      {
        label: "Privacy & Security",
        href: "/privacy",
        icon: ShieldCheck,
        description: "What's stored, how it's encrypted, and what the AI can see.",
      },
      {
        label: "Secure Vault",
        href: "/vault",
        icon: KeyRound,
        description: "End-to-end encrypted notes only you can read.",
      },
    ],
  },
];

/**
 * Pages that share one place in the menu. Each keeps its own address; the menu lists the first, and a
 * row of tabs at the top moves between them.
 */
export const PAGE_GROUPS: { href: string; label: string }[][] = [
  [
    { href: "/planner", label: "Today" },
    { href: "/tomorrow", label: "Tomorrow" },
  ],
  [
    { href: "/health", label: "Health" },
    { href: "/nutrition", label: "Food" },
  ],
  [
    { href: "/analytics", label: "Charts" },
    { href: "/timeline", label: "Timeline" },
  ],
  [
    { href: "/college", label: "Courses" },
    { href: "/internship", label: "Internship" },
  ],
];

const within = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** The tabs a page belongs to, or null when it stands alone. */
export function pageGroup(pathname: string) {
  return PAGE_GROUPS.find((group) => group.some((page) => within(pathname, page.href))) ?? null;
}

/** The address the menu lists for this page: its own, or the one it shares a place with. */
export function menuHref(pathname: string): string {
  const group = pageGroup(pathname);
  return group && !within(pathname, group[0]!.href) ? group[0]!.href : pathname;
}

/** Is this menu item (or a page that shares its place) the one on screen? */
export function isActiveItem(href: string, pathname: string): boolean {
  return within(menuHref(pathname), href);
}

/** The always-visible six. The rest live behind "More". */
export const EVERYDAY_SECTION: NavSection = NAV_SECTIONS[0]!;
export const MORE_SECTIONS: NavSection[] = NAV_SECTIONS.slice(1);

/** Flat list of every nav item. */
export const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((section) => section.items);

/** All shell route paths. */
export const NAV_HREFS: string[] = NAV_ITEMS.map((item) => item.href);

/** Look up a nav item by its route (throws in dev if the route is unknown). */
export function getNavItem(href: string): NavItem {
  const item = NAV_ITEMS.find((navItem) => navItem.href === href);
  if (!item) throw new Error(`Unknown nav route: ${href}`);
  return item;
}

/** Find the nav item + section that owns a given pathname. */
export function resolveActive(pathname: string): { section: NavSection; item: NavItem } | null {
  let best: { section: NavSection; item: NavItem } | null = null;
  const path = menuHref(pathname);
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (within(path, item.href)) {
        // Prefer the most specific (longest) matching href, so a nested page wins
        // over its parent.
        if (!best || item.href.length > best.item.href.length) best = { section, item };
      }
    }
  }
  return best;
}
