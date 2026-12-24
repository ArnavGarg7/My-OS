"use client";

import { Badge, PageHeader, Text } from "@myos/ui";
import { PageContainer, PageLoading, PageTabs, QuickStats } from "@/components/framework";
import { useNav } from "@/lib/shell/use-nav";
import { useLife } from "./use-life";
import { RoutinesPanel } from "./RoutinesPanel";
import { MedicationTracker } from "./MedicationTracker";
import { SupplementTracker } from "./SupplementTracker";
import { WorkoutPrograms } from "./WorkoutPrograms";
import { WorkoutLoggerDialog } from "./WorkoutLoggerDialog";
import { ExerciseLibrary } from "./ExerciseLibrary";
import { BodyComposition } from "./BodyComposition";
import { InjuryLog } from "./InjuryLog";
import { DoctorAppointments } from "./DoctorAppointments";
import { PersonalGrowth } from "./PersonalGrowth";
import { RECOMMENDATION_BADGE, RECOMMENDATION_LABEL, ReadinessIcon } from "./life-icons";

/**
 * Routines & care (/life). The medicines tab is the owner's only: Google Play counts a medicine tracker as
 * a medical app, which a personal developer account may not publish.
 *
 * Habits are not here: they have their own page.
 */
export function LifeDashboard() {
  const life = useLife();
  const { isOwner } = useNav();

  if (life.isLoading && life.habits.length === 0 && !life.summary) {
    return <PageLoading label="Opening your routines…" />;
  }

  const r = life.readiness;

  return (
    <PageContainer aurora>
      <PageHeader
        title="Routines & care"
        description={
          isOwner
            ? "Routines, medicines, workouts, appointments and your vision board."
            : "Routines, workouts, body measurements and your vision board."
        }
      />

      {r ? (
        <div className="border-border-subtle flex flex-wrap items-center gap-4 rounded-md border p-4">
          <span className="flex items-center gap-2">
            <ReadinessIcon size={18} aria-hidden className="text-success" />
            <Text variant="heading-m">{r.score}</Text>
            <Text variant="caption" tone="subtle">
              readiness
            </Text>
          </span>
          <Badge size="sm" variant={RECOMMENDATION_BADGE[r.trainingRecommendation]}>
            Train: {RECOMMENDATION_LABEL[r.trainingRecommendation]}
          </Badge>
          <Badge size="sm" variant={RECOMMENDATION_BADGE[r.workRecommendation]}>
            Work: {RECOMMENDATION_LABEL[r.workRecommendation]}
          </Badge>
          <Badge size="sm" variant={RECOMMENDATION_BADGE[r.studyRecommendation]}>
            Study: {RECOMMENDATION_LABEL[r.studyRecommendation]}
          </Badge>
          <Text variant="caption" tone="subtle">
            Recovery {r.recovery} · Risk {r.risk}
          </Text>
        </div>
      ) : null}

      {life.portfolio ? (
        <QuickStats
          items={[
            { label: "Routines", value: life.portfolio.activeRoutines },
            ...(isOwner ? [{ label: "Medicines", value: life.portfolio.activeMedications }] : []),
            { label: "Workouts this week", value: life.portfolio.workoutsThisWeek },
            { label: "Vision board", value: life.portfolio.visionItems },
          ]}
        />
      ) : null}

      <PageTabs
        main={[
          { value: "routines", label: "Routines", content: <RoutinesPanel life={life} /> },
          {
            value: "workouts",
            label: "Workouts",
            content: (
              <>
                <div className="mb-4">
                  <WorkoutLoggerDialog />
                </div>
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <WorkoutPrograms workouts={life.workouts} onLog={life.logWorkout} />
                  {life.workouts.length > 0 ? <ExerciseLibrary workouts={life.workouts} /> : null}
                </div>
              </>
            ),
          },
          ...(isOwner
            ? [
                {
                  value: "health",
                  label: "Medicines & doctor",
                  content: (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <MedicationTracker
                        medications={life.medications}
                        onAdd={life.createMedication}
                        onLog={life.logMedication}
                      />
                      <SupplementTracker
                        supplements={life.supplements}
                        onAdd={life.createSupplement}
                      />
                      <InjuryLog injuries={life.injuries} onAdd={life.createInjury} />
                      <DoctorAppointments
                        appointments={life.appointments}
                        onAdd={life.createAppointment}
                        onComplete={life.completeAppointment}
                      />
                    </div>
                  ),
                },
              ]
            : []),
          {
            value: "body",
            label: "Body",
            content: <BodyComposition body={life.body} onLog={life.logBody} />,
          },
          {
            value: "growth",
            label: "Vision",
            content: (
              <PersonalGrowth
                vision={life.vision}
                reviews={life.reviews}
                onAddVision={life.createVision}
                onStartReview={life.createReview}
              />
            ),
          },
        ]}
      />
    </PageContainer>
  );
}
