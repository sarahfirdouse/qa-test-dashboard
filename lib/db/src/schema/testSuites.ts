import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { testCasesTable } from "./testCases";

export const testSuitesTable = pgTable("test_suites", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const testSuiteTestCasesTable = pgTable("test_suite_test_cases", {
  id: serial("id").primaryKey(),
  suiteId: integer("suite_id")
    .notNull()
    .references(() => testSuitesTable.id, { onDelete: "cascade" }),
  testCaseId: integer("test_case_id")
    .notNull()
    .references(() => testCasesTable.id, { onDelete: "cascade" }),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTestSuiteSchema = createInsertSchema(testSuitesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTestSuite = z.infer<typeof insertTestSuiteSchema>;
export type TestSuite = typeof testSuitesTable.$inferSelect;
