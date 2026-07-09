import { config as loadEnv } from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.join(__dirname, "../.env") });
import cors from "cors";
import {
  parseAllowedOrigins,
  createCorsOriginChecker,
} from "./utils/corsOrigins.js";
import fileUpload from "express-fileupload";
import jobsRouter from "./routes/jobs/index.js";
import regionsRouter from "./routes/regions.js";
import shareRouter from "./routes/share.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { rewriteLegacyApiPaths } from "./middleware/legacyApiPaths.js";
import { securityHeaders } from "./middleware/security.js";
import { createRateLimiter } from "./middleware/rateLimit.js";
import { demoConfig, getPublicDemoInfo } from "./config/demo.js";
import { purgeExpiredJobs } from "./store/jobStore.js";

const app = express();
const PORT = process.env.PORT ?? 8080;
const allowedOrigins = parseAllowedOrigins();
const HOUR = 60 * 60 * 1000;

app.set("trust proxy", 1);

app.use(securityHeaders);
app.use(
  cors({
    origin: createCorsOriginChecker(allowedOrigins),
    credentials: true,
  })
);
app.use(express.json({ limit: "256kb" }));
app.use(
  fileUpload({
    limits: { fileSize: 10 * 1024 * 1024 },
    abortOnLimit: true,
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
  res.json({
    status: "ok",
    version: "2.0.0",
    ...getPublicDemoInfo(),
  });
});

app.use("/api/jobs", jobsRouter);
app.use("/api/share", shareRouter);
app.use("/api/regions", regionsRouter);

app.use(errorHandler);

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

async function runJobCleanup() {
  try {
    const removed = await purgeExpiredJobs();
    if (removed > 0) {
      console.log(`Purged ${removed} expired job(s).`);
    }
  } catch (err) {
    console.error("Job cleanup failed:", err.message);
  }
}

runJobCleanup();
setInterval(runJobCleanup, CLEANUP_INTERVAL_MS);

app.listen(PORT, () => {
  console.log(`TexDio server running on http://localhost:${PORT}`);
  console.log(`CORS allowed origins: ${allowedOrigins.join(", ")}`);
  if (demoConfig.enabled) {
    console.log("Demo mode enabled — Azure usage limits are active.");
  }
});