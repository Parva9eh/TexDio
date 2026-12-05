import os from "os";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import fileUpload from "express-fileupload";
import {
  parseAllowedOrigins,
  createCorsOriginChecker,
} from "./utils/corsOrigins.js";
import jobsRouter from "./routes/jobs/index.js";
import regionsRouter from "./routes/regions.js";
import shareRouter from "./routes/share.js";
import clarifyRouter, { clarifyGuard, speakGuard } from "./routes/clarify.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { rewriteLegacyApiPaths } from "./middleware/legacyApiPaths.js";
import { securityHeaders } from "./middleware/security.js";
import { createRateLimiter } from "./middleware/rateLimit.js";
import { demoConfig, getPublicDemoInfo } from "./config/demo.js";
import { isRedisConfigured } from "./utils/redisClient.js";
import { getAudioFormat } from "./config/audio.js";
import { jobsEnabled } from "./config/jobs.js";

const HOUR = 60 * 60 * 1000;

export function createApp() {
  const app = express();
  const allowedOrigins = parseAllowedOrigins();

  app.set("trust proxy", 1);
  app.locals.allowedOrigins = allowedOrigins;

  app.use(securityHeaders);
  app.use(
    cors({
      origin: createCorsOriginChecker(allowedOrigins),
      credentials: true,
    })
  );
  app.use(cookieParser());
  // Count clarify and Listen before the body is parsed or an image is decoded.
  app.use("/api/clarify/speak", speakGuard);
  app.use("/api/clarify", (req, res, next) => {
    if (req.path === "/speak") return next();
    return clarifyGuard(req, res, next);
  });
  app.use(express.json({ limit: "256kb" }));
  app.use(
    fileUpload({
      limits: { fileSize: 10 * 1024 * 1024 },
      abortOnLimit: true,
      useTempFiles: true,
      tempFileDir: os.tmpdir(),
    })
  );

  const globalLimiter = createRateLimiter({
    windowMs: HOUR,
    max: demoConfig.enabled ? demoConfig.maxRequestsPerHour : 600,
    scope: "global",
  });

  app.use(rewriteLegacyApiPaths);
  app.use("/api", globalLimiter);

  app.get("/api/health", (_req, res) => {
    const audio = getAudioFormat();
    res.json({
      status: "ok",
      version: "2.0.0",
      audioFormat: audio.ext,
      rateLimitStore: isRedisConfigured() ? "redis" : "memory",
      ...getPublicDemoInfo(),
    });
  });

  app.use("/api/clarify", clarifyRouter);
  if (jobsEnabled()) {
    app.use("/api/jobs", jobsRouter);
    app.use("/api/share", shareRouter);
  }
  app.use("/api/regions", regionsRouter);

  app.use(errorHandler);
  return app;
}
