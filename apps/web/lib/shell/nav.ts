import {
  BarChart3,
  BookOpen,
  Boxes,
  LayoutDashboard,
  Briefcase,
  CalendarClock,
  FolderKanban,
  Users2,
  GraduationCap,
  CalendarDays,
  HeartPulse,
  Inbox,
  LayoutGrid,
  ListChecks,
  Milestone,
  MoonStar,
  Salad,
  KeyRound,
  Settings,
  ShieldCheck,
  Bell,
  Sun,
  Target,
  Timer,
  Wallet,
  Workflow,
  Brain,
  Activity,
  Zap,
  Cpu,
  Compass,
  Bot,
  Radar,
  TrendingUp,
  Repeat,
  Rocket,
  Plug,
  Fingerprint,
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
        description: "Lay your day out hour by hour.",
      },
      {
        label: "Tomorrow",
        href: "/tomorrow",
        icon: MoonStar,
        description: "Wrap up today and set up tomorrow.",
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
        description: "Courses, assignments, and exams.",
      },
      {
        label: "Internship",
        href: "/internship",
        icon: Briefcase,
        description: "Work log, meetings, and learnings.",
      },
      {
        label: "Collaboration",
        href: "/collaboration",
        icon: Users2,
        description: "People, shared work, and discussions.",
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
        description: "Sleep, readiness, water and workouts.",
      },
      {
        label: "Nutrition",
        href: "/nutrition",
        icon: Salad,
        description: "Meals, water and weight.",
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
        label: "Predictions",
        href: "/prediction",
        icon: TrendingUp,
        description: "What's likely to happen, from your own history.",
      },
      {
        label: "What it learned",
        href: "/adaptation",
        icon: Fingerprint,
        description: "What the app has learned about you.",
      },
      {
        label: "Analytics",
        href: "/analytics",
        icon: BarChart3,
        description: "Charts of what you've got done.",
      },
      {
        label: "Timeline",
        href: "/timeline",
        icon: Milestone,
        description: "Everything you've done, in order.",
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
  {
    label: "Advanced",
    blurb: "How the app works underneath. You rarely need these.",
    items: [
      {
        label: "Overview",
        href: "/command-center",
        icon: LayoutGrid,
        description: "Everything at a glance.",
      },
      {
        label: "Signals",
        href: "/signals",
        icon: Radar,
        description: "Risks and openings worth knowing about.",
      },
      {
        label: "Automation",
        href: "/automation",
        icon: Zap,
        description: "Rules that run on their own.",
      },
      {
        label: "Autopilot",
        href: "/autopilot",
        icon: Rocket,
        description: "Changes the app suggests for your approval.",
      },
      {
        label: "Orchestration",
        href: "/orchestration",
        icon: Workflow,
        description: "How the app's engines are running.",
      },
      {
        label: "AI diagnostics",
        href: "/ai",
        icon: Cpu,
        description: "Provider, cost and diagnostic details.",
      },
    ],
  },
];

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
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
        // Prefer the most specific (longest) matching href, so /ai/settings wins
        // over /ai.
        if (!best || item.href.length > best.item.href.length) best = { section, item };
      }
    }
  }
  return best;
}
