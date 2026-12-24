import { router, publicProcedure } from "../trpc";
import { getDb } from "../db";
import { meRouter } from "./me";
import { pushRouter } from "./push";
import { todayRouter } from "../today/router";
import { inboxRouter } from "../inbox/router";
import { taskRouter } from "../task/router";
import { plannerRouter } from "../planner/router";
import { calendarRouter } from "../calendar/router";
import { projectRouter } from "../project/router";
import { journalRouter } from "../journal/router";
import { healthRouter } from "../health/router";
import { financeRouter } from "../finance/router";
import { goalRouter } from "../goal/router";
import { timelineRouter } from "../timeline/router";
import { analyticsRouter } from "../analytics/router";
import { tomorrowRouter } from "../tomorrow/router";
import { focusRouter } from "../focus/router";
import { notificationRouter } from "../notification/router";
import { automationRouter } from "../automation/router";
import { orchestrationRouter } from "../orchestration/router";
import { knowledgeRouter } from "../knowledge/router";
import { lifeRouter } from "../life/router";
import { resourceRouter } from "../resource/router";
import { intelligenceRouter } from "../intelligence/router";
import { aiRouter } from "../ai/router";
import { chiefRouter } from "../chief/router";
import { assistantRouter } from "../assistant/router";
import { signalsRouter } from "../signals/router";
import { predictionRouter } from "../prediction/router";
import { autopilotRouter } from "../autopilot/router";
import { connectorsRouter } from "../connectors/router";
import { adaptationRouter } from "../adaptation/router";
import { proactiveRouter } from "../proactive/router";
import { collaborationRouter } from "../collaboration/router";
import { syncRouter } from "../sync/router";
import { interactionRouter } from "../interaction/router";
import { vaultRouter } from "../vault/router";
import { educationRouter } from "../education/router";
import { nutritionRouter } from "../nutrition/router";

/**
 * Root tRPC router (04 §5). Feature routers (tasks, planner, health, …) mount
 * here. Sprint 1.5 adds `me` (identity + personalization).
 */
export const appRouter = router({
  me: meRouter,
  push: pushRouter,
  today: todayRouter,
  inbox: inboxRouter,
  task: taskRouter,
  planner: plannerRouter,
  calendar: calendarRouter,
  project: projectRouter,
  health: healthRouter,
  journal: journalRouter,
  finance: financeRouter,
  goal: goalRouter,
  timeline: timelineRouter,
  analytics: analyticsRouter,
  tomorrow: tomorrowRouter,
  focus: focusRouter,
  notification: notificationRouter,
  automation: automationRouter,
  orchestration: orchestrationRouter,
  knowledge: knowledgeRouter,
  life: lifeRouter,
  resource: resourceRouter,
  intelligence: intelligenceRouter,
  ai: aiRouter,
  chief: chiefRouter,
  assistant: assistantRouter,
  signals: signalsRouter,
  prediction: predictionRouter,
  autopilot: autopilotRouter,
  connectors: connectorsRouter,
  adaptation: adaptationRouter,
  proactive: proactiveRouter,
  collaboration: collaborationRouter,
  sync: syncRouter,
  interaction: interactionRouter,
  vault: vaultRouter,
  education: educationRouter,
  nutrition: nutritionRouter,
  system: router({
    health: publicProcedure.query(async () => {
      let db = false;
      try {
        await getDb().sql`SELECT 1`;
        db = true;
      } catch {
        db = false;
      }
      return {
        ok: true,
        db,
        service: "myos-web",
        ts: new Date().toISOString(),
      };
    }),
  }),
});

export type AppRouter = typeof appRouter;
