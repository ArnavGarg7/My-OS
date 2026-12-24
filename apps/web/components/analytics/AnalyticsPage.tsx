"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReportType, ScoreArea, ScoreBoard } from "@myos/core/analytics";
import { Button, EmptyState, PageHeader, Text, cn } from "@myos/ui";
import { PageContainer, PageLoading } from "@/components/framework";
import { useAnalyticsPage, type AnalyticsSection } from "./use-analytics-page";
import { SECTION_ICON } from "./analytics-icons";
import { AnalyticsFilters } from "./AnalyticsFilters";
import { ScoreTile } from "./AnalyticsCharts";
import { ProductivityDashboard } from "./ProductivityDashboard";
import { FocusDashboard } from "./FocusDashboard";
import { CalendarDashboard } from "./CalendarDashboard";
import { ProjectDashboard } from "./ProjectDashboard";
import { GoalDashboard } from "./GoalDashboard";
import { HealthDashboard } from "./HealthDashboard";
import { FinanceDashboard } from "./FinanceDashboard";
import { JournalDashboard } from "./JournalDashboard";
import { RecentActivity } from "./RecentActivity";
import { AnalyticsTimeline } from "./AnalyticsTimeline";
import { WeeklyReview } from "./WeeklyReview";

const VIEWS: { key: AnalyticsSection; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "review", label: "Weekly review" },
  { key: "timeline", label: "Activity" },
];

/** Each scored area, and what to do when there is nothing to score yet. */
const AREAS: {
  key: Exclude<ScoreArea, "planner">;
  label: string;
  hint: string;
  action: string;
  href: string;
}[] = [
  {
    key: "productivity",
    label: "Productivity",
    hint: "Add and finish a few tasks to see this.",
    action: "Open Tasks",
    href: "/tasks",
  },
  {
    key: "focus",
    label: "Focus",
    hint: "Run a focus session to see this.",
    action: "Start focusing",
    href: "/focus",
  },
  {
    key: "health",
    label: "Health",
    hint: "Log last night's sleep to see this.",
    action: "Log sleep",
    href: "/health",
  },
  {
    key: "goals",
    label: "Goals",
    hint: "Set a goal to see this.",
    action: "Set a goal",
    href: "/goals",
  },
  {
    key: "finance",
    label: "Finance",
    hint: "Add your income or a budget to see this.",
    action: "Open Finance",
    href: "/finance",
  },
  {
    key: "journal",
    label: "Journal",
    hint: "Write a journal entry to see this.",
    action: "Write one",
    href: "/journal",
  },
];

/** Areas with details but no score of their own. */
const DETAILS: { key: AnalyticsSection; label: string }[] = [
  { key: "calendar", label: "Calendar" },
  { key: "projects", label: "Projects" },
];

const TIMED: AnalyticsSection[] = [
  "productivity",
  "focus",
  "calendar",
  "projects",
  "goals",
  "journal",
  "timeline",
];

/**
 * Analytics — how things are going, for the areas you actually use. An area with nothing logged says
 * what to do about it instead of showing a bad score.
 */
export function AnalyticsPage() {
  const a = useAnalyticsPage();
  if (a.isLoading && !a.summary) return <PageLoading label="Crunching your numbers…" />;

  const open = (key: AnalyticsSection) => {
    a.setSection(key);
    a.selectMetric(key);
  };
  const isView = VIEWS.some((v) => v.key === a.section);
  const area = AREAS.find((x) => x.key === a.section);
  const title = area?.label ?? DETAILS.find((d) => d.key === a.section)?.label;
  const scores = a.summary?.scores ?? null;

  return (
    <PageContainer aurora>
      <PageHeader title="Analytics" description="How things are going, based on what you log." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {isView ? (
            VIEWS.map((v) => (
              <Button
                key={v.key}
                size="sm"
                variant={a.section === v.key ? "secondary" : "ghost"}
                aria-pressed={a.section === v.key}
                onClick={() => open(v.key)}
              >
                {v.label}
              </Button>
            ))
          ) : (
            <>
              <Button size="sm" variant="ghost" onClick={() => open("overview")}>
                <ArrowLeft size={14} aria-hidden />
                Overview
              </Button>
              <Text variant="heading-s">{title}</Text>
            </>
          )}
        </div>
        {TIMED.includes(a.section) ? (
          <AnalyticsFilters period={a.period} onPeriod={a.setPeriod} />
        ) : null}
      </div>

      <div className={cn("w-full pb-8", a.section !== "overview" && "max-w-3xl")}>
        {a.section === "overview" ? (
          scores ? (
            <Overview scores={scores} onOpen={open} />
          ) : null
        ) : area && scores && !scores.tracked.includes(area.key) ? (
          <EmptyState
            icon={SECTION_ICON[area.key]}
            title="Nothing to show yet"
            description={area.hint}
            action={
              <Button asChild size="sm">
                <Link href={area.href}>{area.action}</Link>
              </Button>
            }
          />
        ) : (
          <SectionBody sectionKey={a.section} period={a.period} />
        )}
      </div>
    </PageContainer>
  );
}

function Overview({
  scores,
  onOpen,
}: {
  scores: ScoreBoard;
  onOpen: (key: AnalyticsSection) => void;
}) {
  const tracked = AREAS.filter((x) => scores.tracked.includes(x.key));
  const untracked = AREAS.filter((x) => !scores.tracked.includes(x.key));

  return (
    <div className="flex flex-col gap-8">
      <RecentActivity />
      {tracked.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            <ScoreTile label="Overall" score={scores.overall} />
            {tracked.map((x) => (
              <ScoreTile
                key={x.key}
                label={x.label}
                score={scores[x.key]}
                onClick={() => onOpen(x.key)}
              />
            ))}
          </div>
        </>
      ) : null}

      {untracked.length > 0 ? (
        <section className="flex flex-col gap-2">
          <Text asChild variant="heading-s">
            <h2>{tracked.length > 0 ? "Not scored yet" : "Get your first score"}</h2>
          </Text>
          {tracked.length === 0 ? (
            <Text variant="body-m" tone="muted">
              Any one of these is enough to start.
            </Text>
          ) : null}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {untracked.map((x) => {
              const Icon = SECTION_ICON[x.key];
              return (
                <li key={x.key}>
                  <Link
                    href={x.href}
                    className="border-border hover:border-accent hover:bg-elevated flex h-full items-start gap-3 rounded-lg border p-4 transition-colors"
                  >
                    <span className="bg-elevated text-accent flex size-9 shrink-0 items-center justify-center rounded-full">
                      <Icon size={17} aria-hidden />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <Text variant="body-m">{x.label}</Text>
                      <Text variant="body-s" tone="muted">
                        {x.hint}
                      </Text>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {tracked.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <Text variant="body-s" tone="muted">
            More detail:
          </Text>
          {DETAILS.map((d) => (
            <Button key={d.key} size="sm" variant="ghost" onClick={() => onOpen(d.key)}>
              {d.label}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SectionBody({ sectionKey, period }: { sectionKey: AnalyticsSection; period: ReportType }) {
  switch (sectionKey) {
    case "productivity":
      return <ProductivityDashboard period={period} />;
    case "focus":
      return <FocusDashboard period={period} />;
    case "calendar":
      return <CalendarDashboard period={period} />;
    case "projects":
      return <ProjectDashboard period={period} />;
    case "goals":
      return <GoalDashboard period={period} />;
    case "health":
      return <HealthDashboard />;
    case "finance":
      return <FinanceDashboard />;
    case "journal":
      return <JournalDashboard period={period} />;
    case "timeline":
      return <AnalyticsTimeline period={period} />;
    case "review":
      return <WeeklyReview />;
    default:
      return null;
  }
}
