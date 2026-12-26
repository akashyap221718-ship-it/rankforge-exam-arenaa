import cors from "cors";
import express from "express";
import helmet from "helmet";
import apiRoutes from "../routes/index.js";
import { errorHandler, notFound } from "../middlewares/errors.js";
import { attachAuthSession } from "../middlewares/authSession.js";

export function createApp(expressModule = express) {
  const app = expressModule();
  const allowedOrigins = new Set(
    (process.env.CLIENT_ORIGIN || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
  // FRONTEND_URL is the primary browser origin; CLIENT_ORIGIN can add more.
  if (process.env.FRONTEND_URL?.trim()) {
    allowedOrigins.add(new URL(process.env.FRONTEND_URL).origin);
  }

  app.disable("x-powered-by");
  if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      credentials: true,
      origin(origin, callback) {
        const allowed =
          !origin ||
          allowedOrigins.has(origin) ||
          (allowedOrigins.size === 0 && process.env.NODE_ENV !== "production");
        callback(
          allowed ? null : new Error("Origin is not allowed by CORS"),
          allowed,
        );
      },
    }),
  );
  app.use(expressModule.json({ limit: "1mb" }));
  app.use(attachAuthSession);

  app.get("/api/v1/healthz", (_req, res) => res.json({ status: "ok" }));
  app.use("/api/v1", apiRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
