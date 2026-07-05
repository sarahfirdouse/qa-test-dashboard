import { Router, type IRouter } from "express";
import { DemoLoginBody } from "@workspace/api-zod";

const router: IRouter = Router();

// Demo login endpoint — used as a test target
router.post("/demo/login", async (req, res): Promise<void> => {
  const parsed = DemoLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { username, password } = parsed.data;

  // Demo credentials
  if (username === "admin" && password === "password123") {
    res.json({
      success: true,
      token: "demo-jwt-token-abc123",
      user: { id: 1, username: "admin", role: "admin" },
    });
    return;
  }

  if (username === "qa" && password === "qatest") {
    res.json({
      success: true,
      token: "demo-jwt-token-qa456",
      user: { id: 2, username: "qa", role: "tester" },
    });
    return;
  }

  res.status(401).json({ error: "Invalid credentials" });
});

// Demo status endpoint
router.get("/demo/status", async (_req, res): Promise<void> => {
  res.json({
    status: "ok",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// Demo products endpoint
router.get("/demo/products", async (_req, res): Promise<void> => {
  res.json([
    { id: 1, name: "Widget Pro", price: 29.99, inStock: true },
    { id: 2, name: "Gadget X", price: 49.99, inStock: true },
    { id: 3, name: "Tool Suite", price: 99.99, inStock: false },
  ]);
});

export default router;
