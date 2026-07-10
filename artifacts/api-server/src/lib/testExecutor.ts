import { db, testRunsTable, testCasesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { Server as SocketServer } from "socket.io";
import { logger } from "./logger";

let io: SocketServer | null = null;

export function setSocketServer(server: SocketServer) {
  io = server;
}

function emit(runId: number, line: string) {
  if (io) {
    io.emit("testRun:log", { runId, line });
  }
}

function emitComplete(runId: number, status: "pass" | "fail", durationMs: number) {
  if (io) {
    io.emit("testRun:complete", { runId, status, durationMs });
  }
}

export function emitNewRun(run: {
  id: number;
  testCaseId: number;
  testCaseTitle: string;
  testCaseType: string;
  triggeredBy: string;
  status: string;
  startedAt: string;
}) {
  if (io) {
    io.emit("testRun:new", run);
  }
}

async function executeApiTest(
  runId: number,
  targetUrl: string,
  expectedResult: string,
  logs: string[],
): Promise<{ status: "pass" | "fail"; logs: string[] }> {
  const log = (line: string) => {
    logs.push(line);
    emit(runId, line);
  };

  log(`[API] Sending GET request to: ${targetUrl}`);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const start = Date.now();
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "QA-Dashboard/1.0" },
    });
    clearTimeout(timeout);
    const elapsed = Date.now() - start;

    log(`[API] Response status: ${response.status} (${elapsed}ms)`);

    const body = await response.text();
    log(`[API] Response body (first 500 chars): ${body.slice(0, 500)}`);

    const statusCode = response.status;
    const expectedLower = expectedResult.toLowerCase();

    // Check status code expectations
    if (expectedLower.includes("200") || expectedLower.includes("status 200")) {
      if (statusCode === 200) {
        log(`[PASS] Status code 200 matches expected`);
        return { status: "pass", logs };
      } else {
        log(`[FAIL] Expected status 200 but got ${statusCode}`);
        return { status: "fail", logs };
      }
    }

    if (expectedLower.includes("401") || expectedLower.includes("unauthorized")) {
      if (statusCode === 401) {
        log(`[PASS] Status 401 matches expected`);
        return { status: "pass", logs };
      } else {
        log(`[FAIL] Expected 401 but got ${statusCode}`);
        return { status: "fail", logs };
      }
    }

    if (expectedLower.includes("404") || expectedLower.includes("not found")) {
      if (statusCode === 404) {
        log(`[PASS] Status 404 matches expected`);
        return { status: "pass", logs };
      } else {
        log(`[FAIL] Expected 404 but got ${statusCode}`);
        return { status: "fail", logs };
      }
    }

    // Check response body
    const bodyLower = body.toLowerCase();
    const keywords = expectedResult
      .split(/[\s,]+/)
      .filter((w) => w.length > 3)
      .map((w) => w.toLowerCase());

    const found = keywords.some((kw) => bodyLower.includes(kw));

    if (found || (response.ok && expectedLower.includes("success"))) {
      log(`[PASS] Response contains expected content`);
      return { status: "pass", logs };
    } else if (response.ok && !expectedLower.includes("fail") && !expectedLower.includes("error")) {
      log(`[PASS] Request succeeded with status ${statusCode}`);
      return { status: "pass", logs };
    } else {
      log(`[FAIL] Response did not match expected: "${expectedResult}"`);
      return { status: "fail", logs };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`[FAIL] Request error: ${message}`);
    return { status: "fail", logs };
  }
}

async function executeUiTest(
  runId: number,
  targetUrl: string,
  expectedResult: string,
  logs: string[],
): Promise<{ status: "pass" | "fail"; logs: string[] }> {
  const log = (line: string) => {
    logs.push(line);
    emit(runId, line);
  };

  log(`[UI] Launching headless browser for: ${targetUrl}`);

  try {
    // Dynamic import to avoid crashing if playwright not installed
    const { chromium } = await import("playwright");

    log(`[UI] Starting Chromium...`);
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    log(`[UI] Navigating to ${targetUrl}`);
    const response = await page.goto(targetUrl, {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });

    const statusCode = response?.status() ?? 0;
    log(`[UI] Page loaded with status ${statusCode}`);

    const title = await page.title();
    log(`[UI] Page title: "${title}"`);

    const pageContent = await page.content();
    const textContent = await page.evaluate(() => document.body.innerText || "");

    log(`[UI] Page text (first 300 chars): ${textContent.slice(0, 300).replace(/\n/g, " ")}`);

    // Check expected result against page content
    const expectedLower = expectedResult.toLowerCase();
    const contentLower = (pageContent + " " + textContent).toLowerCase();

    // Parse keywords from expected result
    const keywords = expectedResult
      .split(/[\s,]+/)
      .filter((w) => w.length > 3)
      .map((w) => w.toLowerCase());

    const foundKeywords = keywords.filter((kw) => contentLower.includes(kw));

    await browser.close();

    if (foundKeywords.length > 0) {
      log(`[PASS] Found expected content: "${foundKeywords.join(", ")}"`);
      return { status: "pass", logs };
    } else if (
      expectedLower.includes("load") ||
      expectedLower.includes("visible") ||
      expectedLower.includes("render")
    ) {
      if (statusCode >= 200 && statusCode < 400) {
        log(`[PASS] Page loaded successfully`);
        return { status: "pass", logs };
      } else {
        log(`[FAIL] Page failed to load (status ${statusCode})`);
        return { status: "fail", logs };
      }
    } else {
      log(`[FAIL] Expected content not found: "${expectedResult}"`);
      return { status: "fail", logs };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`[FAIL] Browser error: ${message}`);
    return { status: "fail", logs };
  }
}

export async function executeTestRun(runId: number): Promise<void> {
  const [run] = await db
    .select()
    .from(testRunsTable)
    .where(eq(testRunsTable.id, runId));

  if (!run) {
    logger.error({ runId }, "Test run not found");
    return;
  }

  const [testCase] = await db
    .select()
    .from(testCasesTable)
    .where(eq(testCasesTable.id, run.testCaseId));

  if (!testCase) {
    logger.error({ runId, testCaseId: run.testCaseId }, "Test case not found");
    return;
  }

  const logs: string[] = [];
  const startTime = Date.now();

  const log = (line: string) => {
    logs.push(line);
    emit(runId, line);
  };

  log(`=== Test Run #${runId} Started ===`);
  log(`Test Case: ${testCase.title}`);
  log(`Type: ${testCase.type.toUpperCase()}`);
  log(`Target: ${testCase.targetUrl}`);
  log(`Expected: ${testCase.expectedResult}`);
  log(`---`);

  try {
    let result: { status: "pass" | "fail"; logs: string[] };

    if (testCase.type === "ui") {
      result = await executeUiTest(runId, testCase.targetUrl, testCase.expectedResult, logs);
    } else {
      result = await executeApiTest(runId, testCase.targetUrl, testCase.expectedResult, logs);
    }

    const durationMs = Date.now() - startTime;
    const finalLog = result.logs.join("\n");

    log(`---`);
    log(`=== Result: ${result.status.toUpperCase()} (${durationMs}ms) ===`);

    await db
      .update(testRunsTable)
      .set({
        status: result.status,
        logs: finalLog,
        durationMs,
        completedAt: new Date(),
      })
      .where(eq(testRunsTable.id, runId));

    emitComplete(runId, result.status, durationMs);
  } catch (err) {
    const durationMs = Date.now() - startTime;
    const message = err instanceof Error ? err.message : String(err);
    log(`[ERROR] Unexpected error: ${message}`);

    await db
      .update(testRunsTable)
      .set({
        status: "fail",
        logs: logs.join("\n"),
        durationMs,
        completedAt: new Date(),
      })
      .where(eq(testRunsTable.id, runId));

    emitComplete(runId, "fail", durationMs);
    logger.error({ err, runId }, "Test execution error");
  }
}
