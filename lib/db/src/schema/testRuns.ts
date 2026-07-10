import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { testCasesTable } from "./testCases";

export const testRunsTable = pgTable("test_runs", {
  id: serial("id").primaryKey(),
  testCaseId: integer("test_case_id")
    .notNull()
    .references(() => testCasesTable.id, { onDelete: "cascade" }),
  suiteRunId: text("suite_run_id"), // null for standalone runs; UUID for suite runs
  status: text("status").notNull().default("running"), // 'running' | 'pass' | 'fail'
  triggeredBy: text("triggered_by").notNull().default("manual"), // 'manual' | 'scheduled'
  logs: text("logs").notNull().default(""),
  durationMs: integer("duration_ms"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const insertTestRunSchema = createInsertSchema(testRunsTable).omit({
  id: true,
  startedAt: true,
});

export type InsertTestRun = z.infer<typeof insertTestRunSchema>;
export type TestRun = typeof testRunsTable.$inferSelect;
