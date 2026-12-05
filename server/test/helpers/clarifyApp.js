import express from "express";
import fileUpload from "express-fileupload";
import { errorHandler } from "../../src/middleware/errorHandler.js";
import { clearRateLimitBuckets } from "../../src/middleware/rateLimit.js";

/**
 * Mini app for clarify route tests.
 * The hourly caps are read when the router module loads, so the env is set
 * before a fresh import. A query string keeps that import off the module cache.
 */
export async function startClarifyApp({
  maxPerHour,
  speakMaxPerHour,
  dailyMax,
} = {}) {
  if (maxPerHour == null) delete process.env.CLARIFY_MAX_PER_HOUR;
  else process.env.CLARIFY_MAX_PER_HOUR = String(maxPerHour);

  if (speakMaxPerHour == null) delete process.env.CLARIFY_SPEAK_MAX_PER_HOUR;
  else process.env.CLARIFY_SPEAK_MAX_PER_HOUR = String(speakMaxPerHour);

  if (dailyMax == null) delete process.env.CLARIFY_DAILY_MAX;
  else process.env.CLARIFY_DAILY_MAX = String(dailyMax);

  clearRateLimitBuckets();

  const routerUrl = new URL("../../src/routes/clarify.js", import.meta.url);
  routerUrl.searchParams.set(
    "harness",
    `${Date.now()}-${Math.random().toString(16).slice(2)}`
  );
  const { default: clarifyRouter, clarifyGuard, speakGuard } = await import(
    routerUrl.href
  );

  const app = express();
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
    })
  );
  app.use("/api/clarify", clarifyRouter);
  app.use(errorHandler);

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;

  return {
    base,
    close() {
      return new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    },
  };
}
