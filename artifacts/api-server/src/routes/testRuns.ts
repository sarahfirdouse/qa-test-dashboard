import { Router, type IRouter } from "express";
import { eq, desc, and, type SQL } from "drizzle-orm";
import { db, testRunsTable, testCasesTable } from "@workspace/db";
import {
  ListTestRunsQueryParams,
  CreateTestRunBody,
  GetTestRunParams,
} from "@workspace/api-zod";
import { executeTestRun, emitNewRun } from "../lib/testExecutor";

const router: IRouter = Router();

router.get("/test-runs", async (req, res): Promise<void> => {
  const parsed = ListTestRunsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { testCaseId, limit } = parsed.data;

  const conditions: SQL[] = [];
  if (testCaseId) conditions.push(eq(testRunsTable.testCaseId, testCaseId));

  const rows = await db
    .select({
      id: testRunsTable.id,
      testCaseId: testRunsTable.testCaseId,
      suiteRunId: testRunsTable.suiteRunId,
      status: testRunsTable.status,
      triggeredBy: testRunsTable.triggeredBy,
      durationMs: testRunsTable.durationMs,
      startedAt: testRunsTable.startedAt,
      completedAt: testRunsTable.completedAt,
      testCaseTitle: testCasesTable.title,
      testCaseType: testCasesTable.type,
    })
    .from(testRunsTable)
    .innerJoin(testCasesTable, eq(testRunsTable.testCaseId, testCasesTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(testRunsTable.startedAt))
    .limit(limit ?? 50);

  res.json(rows);
});

router.post("/test-runs", async (req, res): Promise<void> => {
  const parsed = CreateTestRunBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Verify test case exists
  const [testCase] = await db
    .select()
    .from(testCasesTable)
    .where(eq(testCasesTable.id, parsed.data.testCaseId));

  if (!testCase) {
    res.status(404).json({ error: "Test case not found" });
    return;
  }

  const [run] = await db
    .insert(testRunsTable)
    .values({
      testCaseId: parsed.data.testCaseId,
      status: "running",
      triggeredBy: "manual",
      logs: "",
    })
    .returning();

  const newRunPayload = {
    id: run.id,
    testCaseId: run.testCaseId,
    testCaseTitle: testCase.title,
    testCaseType: testCase.type,
    triggeredBy: run.triggeredBy,
    status: run.status,
    startedAt: run.startedAt.toISOString(),
  };

  emitNewRun(newRunPayload);

  // Fire off execution asynchronously
  executeTestRun(run.id).catch((err) => {
    req.log.error({ err, runId: run.id }, "Test execution error");
  });

  res.status(202).json({
    ...run,
    testCaseTitle: testCase.title,
    testCaseType: testCase.type,
  });
});

router.get("/test-runs/:id", async (req, res): Promise<void> => {
  const params = GetTestRunParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [run] = await db
    .select()
    .from(testRunsTable)
    .where(eq(testRunsTable.id, params.data.id));

  if (!run) {
    res.status(404).json({ error: "Test run not found" });
    return;
  }

  const [testCase] = await db
    .select()
    .from(testCasesTable)
    .where(eq(testCasesTable.id, run.testCaseId));

  res.json({
    ...run,
    testCase: testCase ?? null,
  });
});

export default router;
