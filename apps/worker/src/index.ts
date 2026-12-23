import PgBoss from "pg-boss";
import { loadRootEnv, parseServerEnv } from "@myos/shared/env";
import { createDb } from "@myos/db";
import { callInternal } from "./internal";
import { logger } from "./logger";

loadRootEnv();

/**
 * My OS worker (docs/specs/04_System_Architecture.md §2 / §11).
 *
 * Owns pg-boss: cron schedules, queue consumers, the notification dispatcher,
 * the automation engine, AI background jobs and backups. All of those land from
 * Sprint 1.2 onward — Sprint 1.1 boots the process, verifies the DB connection,
 * starts pg-boss (which provisions its own `pgboss` schema — not an application
 * table) and emits a heartbeat. Safe to restart at any time (jobs are durable).
 */
const HEARTBEAT_MS = 60_000;

async function main(): Promise<void> {
  const env = parseServerEnv();
  logger.info("worker starting…");

  // 1. Verify database connectivity before doing anything else.
  const dbHandle = createDb(env.DATABASE_URL, { max: 5 });
  await dbHandle.sql`SELECT 1`;
  logger.info("database connection ok");

  // 2. Start pg-boss (durable Postgres-backed queue/scheduler).
  const boss = new PgBoss({ connectionString: env.DATABASE_URL });
  boss.on("error", (error) => logger.error({ err: error }, "pg-boss error"));
  await boss.start();
  logger.info("pg-boss started (queue schema ready)");

  // 3. Heartbeat (Sprint 1.1: log only; DB heartbeat row lands with its table).
  const heartbeat = setInterval(() => {
    logger.info({ ts: new Date().toISOString() }, "worker heartbeat");
  }, HEARTBEAT_MS);

  // 3b. Scheduled calls into the web app, where the services live. Each needs the shared secret.
  const jobs = [
    { queue: "proactive-eval", path: "/api/internal/proactive", cron: env.PROACTIVE_EVAL_CRON },
    {
      queue: "connector-sync",
      path: "/api/internal/connectors/sync",
      cron: env.CONNECTOR_SYNC_CRON,
    },
    // Snoozed / scheduled / quiet-hours notifications: checked every minute.
    {
      queue: "notification-deliver",
      path: "/api/internal/notifications/deliver",
      cron: "* * * * *",
    },
  ];
  const secret = env.MYOS_INTERNAL_SECRET;
  if (secret) {
    for (const job of jobs) {
      await boss.createQueue(job.queue).catch(() => {});
      await boss.work(job.queue, async () => {
        try {
          const result = await callInternal(env.MYOS_APP_URL, job.path, secret);
          logger.info({ job: job.queue, result }, "job ran");
        } catch (error) {
          // Rethrow so pg-boss records the failure — a job that didn't run must never look like one that did.
          logger.error({ err: error, job: job.queue }, "job FAILED");
          throw error;
        }
      });
      await boss.schedule(job.queue, job.cron);
      logger.info({ job: job.queue, cron: job.cron }, "job scheduled");
    }
  } else {
    logger.warn(
      "background jobs are OFF — set MYOS_INTERNAL_SECRET and MYOS_APP_URL to enable them",
    );
  }

  logger.info("worker ready");

  // 4. Graceful shutdown.
  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "worker shutting down…");
    clearInterval(heartbeat);
    await boss.stop({ graceful: true });
    await dbHandle.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error: unknown) => {
  logger.error({ err: error }, "worker fatal error on boot");
  process.exit(1);
});
