import { db, testRunsTable, testCasesTable } from "@workspace/db";
import { eq, count, asc } from "drizzle-orm";
import { logger } from "./logger";
import { executeTestRun, emitNewRun } from "./testExecutor";

const MAX_RUNS = 40;
const MIN_INTERVAL_MS = 3 * 60 * 1000;
const MAX_INTERVAL_MS = 5 * 60 * 1000;

function randomInterval(): number {
  return Math.floor(Math.random() * (MAX_INTERVAL_MS - MIN_INTERVAL_MS + 1)) + MIN_INTERVAL_MS;
}

async function pruneOldRuns(): Promise<void> {
  const [{ total }] = await db.select({ total: count() }).from(testRunsTable);
  if (total > MAX_RUNS) {
    const toDelete = total - MAX_RUNS;
    const oldest = await db
      .select({ id: testRunsTable.id })
      .from(testRunsTable)
      .orderBy(asc(testRunsTable.startedAt))
      .limit(toDelete);

    for (const row of oldest) {
      await db.delete(testRunsTable).where(eq(testRunsTable.id, row.id));
    }
    logger.info({ deleted: oldest.length }, "Pruned old test runs");
  }
}

async function runRandomTest(): Promise<void> {
  const activeCases = await db
    .select({ id: testCasesTable.id })
    .from(testCasesTable)
    .where(eq(testCasesTable.status, "active"));

  if (activeCases.length === 0) {
    logger.info("Scheduler: no active test cases to run");
    return;
  }

  const picked = activeCases[Math.floor(Math.random() * activeCases.length)];
  logger.info({ testCaseId: picked.id }, "Scheduler: auto-running test case");

  const [testCase] = await db
    .select()
    .from(testCasesTable)
    .where(eq(testCasesTable.id, picked.id));

  const [run] = await db
    .insert(testRunsTable)
    .values({
      testCaseId: picked.id,
      status: "running",
      triggeredBy: "scheduled",
      logs: "",
    })
    .returning();

  emitNewRun({
    id: run.id,
    testCaseId: run.testCaseId,
    testCaseTitle: testCase?.title ?? `Test #${run.testCaseId}`,
    testCaseType: testCase?.type ?? "api",
    triggeredBy: run.triggeredBy,
    status: run.status,
    startedAt: run.startedAt.toISOString(),
  });

  executeTestRun(run.id).catch((err) => {
    logger.error({ err, runId: run.id }, "Scheduler: test execution error");
  });

  await pruneOldRuns();
}

let schedulerTimeout: NodeJS.Timeout | null = null;

function scheduleNext(): void {
  const delay = randomInterval();
  logger.info({ delayMs: delay }, "Scheduler: next auto-run scheduled");
  schedulerTimeout = setTimeout(async () => {
    try {
      await runRandomTest();
    } catch (err) {
      logger.error({ err }, "Scheduler: error during auto-run");
    }
    scheduleNext();
  }, delay);
}

export function startScheduler(): void {
  logger.info("Scheduler: starting background test auto-runner");
  scheduleNext();
}

export function stopScheduler(): void {
  if (schedulerTimeout) {
    clearTimeout(schedulerTimeout);
    schedulerTimeout = null;
    logger.info("Scheduler: stopped");
  }
}
