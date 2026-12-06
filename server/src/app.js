import path from "node:path";
import fs from "node:fs";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { attachUser, publicConfigPayload, asyncHandler } from "./middleware.js";
import { maybeAdvanceSessions } from "./scheduler.js";
import { getDb } from "./db.js";
import authRoutes from "./routes/auth.js";
import meRoutes from "./routes/me.js";
import surveyRoutes from "./routes/survey.js";
import sessionRoutes from "./routes/sessions.js";
import resultRoutes from "./routes/results.js";
import poolRoutes from "./routes/pool.js";
import orgRoutes from "./routes/org.js";
import devRoutes from "./routes/dev.js";

function cronAuthorized(req) {
  const secret = config.cronSecret;
  if (!secret) return false;
  const auth = req.headers.authorization || "";
  return auth === `Bearer ${secret}`;
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    cors({
      origin: true,
      credentials: true,
    }),
  );
  // 4MB JSON payload limit to support compressed client-side avatar & lifestyle photos
  app.use(express.json({ limit: "4mb" }));
  app.use(cookieParser());
  app.use(attachUser);

  app.get(
    "/api/health",
    asyncHandler(async (_req, res) => {
      const db = await getDb();
      res.json({
        ok: true,
        product: "松遇",
        version: "2.0.0",
        database: db.dialect,
        persistent: db.dialect === "postgres",
        ...publicConfigPayload(),
      });
    }),
  );

  app.get(
    "/api/cron/advance",
    asyncHandler(async (req, res) => {
      if (!cronAuthorized(req)) return res.status(401).json({ error: "Unauthorized" });
      const result = await maybeAdvanceSessions();
      res.json({ ok: true, ...result });
    }),
  );

  app.use("/api/auth", authRoutes);
  app.use("/api/me", meRoutes);
  app.use("/api/survey", surveyRoutes);
  app.use("/api/sessions", sessionRoutes);
  app.use("/api/results", resultRoutes);
  app.use("/api/pool", poolRoutes);
  app.use("/api/org", orgRoutes);
  app.use("/api/dev", devRoutes);

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "接口不存在" });
  });

  if (!config.isVercel && fs.existsSync(config.clientDist)) {
    app.use(express.static(config.clientDist));
    app.get(/.*/, (req, res, next) => {
      if (req.path.startsWith("/api")) return next();
      res.sendFile(path.join(config.clientDist, "index.html"));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error(err);
    const status = err.status || 500;
    res.status(status).json({ error: status >= 500 ? "服务器开了个小差，请稍后重试" : err.message });
  });

  return app;
}
