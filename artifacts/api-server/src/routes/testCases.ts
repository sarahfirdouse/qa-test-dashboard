import { Router, type IRouter } from "express";
import { eq, and, ilike, type SQL } from "drizzle-orm";
import { db, testCasesTable } from "@workspace/db";
import {
  ListTestCasesQueryParams,
  CreateTestCaseBody,
  GetTestCaseParams,
  UpdateTestCaseParams,
  UpdateTestCaseBody,
  DeleteTestCaseParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/test-cases", async (req, res): Promise<void> => {
  const parsed = ListTestCasesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { type, priority, status, search } = parsed.data;

  const conditions: SQL[] = [];
  if (type) conditions.push(eq(testCasesTable.type, type));
  if (priority) conditions.push(eq(testCasesTable.priority, priority));
  if (status) conditions.push(eq(testCasesTable.status, status));
  if (search) conditions.push(ilike(testCasesTable.title, `%${search}%`));

  const rows = await db
    .select()
    .from(testCasesTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(testCasesTable.createdAt);

  res.json(rows);
});

router.post("/test-cases", async (req, res): Promise<void> => {
  const parsed = CreateTestCaseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [created] = await db
    .insert(testCasesTable)
    .values({
      ...parsed.data,
      status: parsed.data.status ?? "active",
    })
    .returning();

  res.status(201).json(created);
});

router.get("/test-cases/:id", async (req, res): Promise<void> => {
  const params = GetTestCaseParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select()
    .from(testCasesTable)
    .where(eq(testCasesTable.id, params.data.id));

  if (!row) {
    res.status(404).json({ error: "Test case not found" });
    return;
  }

  res.json(row);
});

router.patch("/test-cases/:id", async (req, res): Promise<void> => {
  const params = UpdateTestCaseParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTestCaseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [updated] = await db
    .update(testCasesTable)
    .set(parsed.data)
    .where(eq(testCasesTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Test case not found" });
    return;
  }

  res.json(updated);
});

router.delete("/test-cases/:id", async (req, res): Promise<void> => {
  const params = DeleteTestCaseParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(testCasesTable)
    .where(eq(testCasesTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Test case not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
