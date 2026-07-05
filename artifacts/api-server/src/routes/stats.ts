import { Router, type IRouter } from "express";
import { eq, and, gte, desc } from "drizzle-orm";
import { db, testRunsTable, testCasesTable } from "@workspace/db";
import { GetRunTrendQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/stats", async (req, res): Promise<void> => {
  const [allCases, allRuns] = await Promise.all([
    db.select().from(testCasesTable),
    db.select({
      id: testRunsTable.id,
      testCaseId: testRunsTable.testCaseId,
      status: testRunsTable.status,
      startedAt: testRunsTable.startedAt,
      completedAt: testRunsTable.completedAt,
      durationMs: testRunsTable.durationMs,
      suiteRunId: testRunsTable.suiteRunId,
      testCaseTitle: testCasesTable.title,
      testCaseType: testCasesTable.type,
    })
    .from(testRunsTable)
    .innerJoin(testCasesTable, eq(testRunsTable.testCaseId, testCasesTable.id))
    .orderBy(desc(testRunsTable.startedAt)),
  ]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayRuns = allRuns.filter((r) => new Date(r.startedAt) >= today);
  const completedRuns = allRuns.filter((r) => r.status !== "running");
  const passedRuns = completedRuns.filter((r) => r.status === "pass");
  const failedRuns = completedRuns.filter((r) => r.status === "fail");

  const passRate =
    completedRuns.length > 0
      ? Math.round((passedRuns.length / completedRuns.length) * 100)
      : 0;

  const activeTestCases = allCases.filter((c) => c.status === "active").length;

  const recentRuns = allRuns.slice(0, 10);

  res.json({
    totalTestCases: allCases.length,
    passRate,
    testsRunToday: todayRuns.length,
    failedTests: failedRuns.length,
    totalRuns: allRuns.length,
    activeTestCases,
    recentRuns,
  });
});

router.get("/stats/trend", async (req, res): Promise<void> => {
  const parsed = GetRunTrendQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const limit = parsed.data.limit ?? 10;

  const runs = await db
    .select()
    .from(testRunsTable)
    .where(eq(testRunsTable.status, "running"))
    .orderBy(desc(testRunsTable.startedAt))
    .limit(0); // Exclude running

  // Get the last N completed runs ordered oldest-first for chart display
  const completedRuns = await db
    .select()
    .from(testRunsTable)
    .orderBy(desc(testRunsTable.startedAt))
    .limit(limit * 3); // Fetch extra to group

  const filtered = completedRuns.filter((r) => r.status !== "running");
  const grouped: Array<{ runNumber: number; label: string; pass: number; fail: number; total: number }> = [];

  // Group by day
  const byDay = new Map<string, { pass: number; fail: number }>();
  for (const run of filtered) {
    const day = new Date(run.startedAt).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    if (!byDay.has(day)) byDay.set(day, { pass: 0, fail: 0 });
    const entry = byDay.get(day)!;
    if (run.status === "pass") entry.pass++;
    else if (run.status === "fail") entry.fail++;
  }

  const days = Array.from(byDay.entries()).slice(-limit);

  days.forEach(([label, counts], i) => {
    grouped.push({
      runNumber: i + 1,
      label,
      pass: counts.pass,
      fail: counts.fail,
      total: counts.pass + counts.fail,
    });
  });

  res.json(grouped);
});

export default router;
