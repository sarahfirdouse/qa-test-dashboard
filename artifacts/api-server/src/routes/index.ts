import { Router, type IRouter } from "express";
import healthRouter from "./health";
import testCasesRouter from "./testCases";
import testSuitesRouter from "./testSuites";
import testRunsRouter from "./testRuns";
import statsRouter from "./stats";
import demoRouter from "./demo";

const router: IRouter = Router();

router.use(healthRouter);
router.use(testCasesRouter);
router.use(testSuitesRouter);
router.use(testRunsRouter);
router.use(statsRouter);
router.use(demoRouter);

export default router;
