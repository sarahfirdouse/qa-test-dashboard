import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, testSuitesTable, testSuiteTestCasesTable, testCasesTable, testRunsTable } from "@workspace/db";
import {
  GetTestSuiteParams,
  CreateTestSuiteBody,
  UpdateTestSuiteParams,
  UpdateTestSuiteBody,
  DeleteTestSuiteParams,
  AddTestCaseToSuiteParams,
  AddTestCaseToSuiteBody,
  RemoveTestCaseFromSuiteParams,
  RunTestSuiteParams,
} from "@workspace/api-zod";
import { executeTestRun } from "../lib/testExecutor";
import { randomUUID } from "crypto";

const router: IRouter = Router();

async function getSuiteWithTestCases(suiteId: number) {
  const [suite] = await db
    .select()
    .from(testSuitesTable)
    .where(eq(testSuitesTable.id, suiteId));

  if (!suite) return null;

  const links = await db
    .select({ testCase: testCasesTable })
    .from(testSuiteTestCasesTable)
    .innerJoin(testCasesTable, eq(testSuiteTestCasesTable.testCaseId, testCasesTable.id))
    .where(eq(testSuiteTestCasesTable.suiteId, suiteId));

  return {
    ...suite,
    testCases: links.map((l) => l.testCase),
  };
}

router.get("/test-suites", async (_req, res): Promise<void> => {
  const suites = await db.select().from(testSuitesTable).orderBy(testSuitesTable.createdAt);

  // Add testCaseCount for each suite
  const withCounts = await Promise.all(
    suites.map(async (suite) => {
      const links = await db
        .select()
        .from(testSuiteTestCasesTable)
        .where(eq(testSuiteTestCasesTable.suiteId, suite.id));
      return { ...suite, testCaseCount: links.length };
    }),
  );

  res.json(withCounts);
});

router.post("/test-suites", async (req, res): Promise<void> => {
  const parsed = CreateTestSuiteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [created] = await db
    .insert(testSuitesTable)
    .values(parsed.data)
    .returning();

  res.status(201).json({ ...created, testCaseCount: 0 });
});

router.get("/test-suites/:id", async (req, res): Promise<void> => {
  const params = GetTestSuiteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const detail = await getSuiteWithTestCases(params.data.id);

  if (!detail) {
    res.status(404).json({ error: "Test suite not found" });
    return;
  }

  res.json(detail);
});

router.patch("/test-suites/:id", async (req, res): Promise<void> => {
  const params = UpdateTestSuiteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTestSuiteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [updated] = await db
    .update(testSuitesTable)
    .set(parsed.data)
    .where(eq(testSuitesTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Test suite not found" });
    return;
  }

  const links = await db
    .select()
    .from(testSuiteTestCasesTable)
    .where(eq(testSuiteTestCasesTable.suiteId, updated.id));

  res.json({ ...updated, testCaseCount: links.length });
});

router.delete("/test-suites/:id", async (req, res): Promise<void> => {
  const params = DeleteTestSuiteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(testSuitesTable)
    .where(eq(testSuitesTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Test suite not found" });
    return;
  }

  res.sendStatus(204);
});

router.post("/test-suites/:id/test-cases", async (req, res): Promise<void> => {
  const params = AddTestCaseToSuiteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = AddTestCaseToSuiteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Check if already linked
  const existing = await db
    .select()
    .from(testSuiteTestCasesTable)
    .where(
      eq(testSuiteTestCasesTable.suiteId, params.data.id),
    );

  const alreadyLinked = existing.some((e) => e.testCaseId === parsed.data.testCaseId);
  if (!alreadyLinked) {
    await db.insert(testSuiteTestCasesTable).values({
      suiteId: params.data.id,
      testCaseId: parsed.data.testCaseId,
    });
  }

  const detail = await getSuiteWithTestCases(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Test suite not found" });
    return;
  }

  res.json(detail);
});

router.delete("/test-suites/:id/test-cases/:testCaseId", async (req, res): Promise<void> => {
  const params = RemoveTestCaseFromSuiteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db
    .delete(testSuiteTestCasesTable)
    .where(eq(testSuiteTestCasesTable.suiteId, params.data.id));

  const detail = await getSuiteWithTestCases(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Test suite not found" });
    return;
  }

  res.json(detail);
});

router.post("/test-suites/:id/run", async (req, res): Promise<void> => {
  const params = RunTestSuiteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const detail = await getSuiteWithTestCases(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Test suite not found" });
    return;
  }

  const suiteRunId = randomUUID();

  const runs = await Promise.all(
    detail.testCases.map(async (tc) => {
      const [run] = await db
        .insert(testRunsTable)
        .values({
          testCaseId: tc.id,
          suiteRunId,
          status: "running",
          logs: "",
        })
        .returning();
      return run;
    }),
  );

  // Fire off execution asynchronously
  runs.forEach((run) => {
    executeTestRun(run.id).catch((err) => {
      req.log.error({ err, runId: run.id }, "Suite run execution error");
    });
  });

  const runsWithTitles = runs.map((run) => {
    const tc = detail.testCases.find((t) => t.id === run.testCaseId);
    return {
      ...run,
      testCaseTitle: tc?.title ?? null,
      testCaseType: tc?.type ?? null,
    };
  });

  res.status(202).json(runsWithTitles);
});

export default router;
