import { config as loadEnv } from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createApp } from "./app.js";
import { purgeExpiredJobs, loadJobsFromDisk } from "./store/jobStore.js";
import { isRedisConfigured, getRedis } from "./utils/redisClient.js";
import { demoConfig } from "./config/demo.js";
import { getAudioFormat } from "./config/audio.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.join(__dirname, "../.env") });

const app = createApp();
const PORT = process.env.PORT ?? 8080;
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

async function start() {
  if (isRedisConfigured()) {
    await getRedis();
  }

  const restored = await loadJobsFromDisk();
  if (restored > 0) {
    console.log(`Restored ${restored} job(s) from disk.`);
  }

  await runJobCleanup();
  setInterval(runJobCleanup, CLEANUP_INTERVAL_MS);

  app.listen(PORT, () => {
    console.log(`TexDio server running on http://localhost:${PORT}`);
    console.log(`CORS allowed origins: ${app.locals.allowedOrigins.join(", ")}`);
    console.log(`TTS audio format: ${getAudioFormat().ext}`);
    console.log(
      `Rate limit store: ${isRedisConfigured() ? "redis" : "memory"}`
    );
    if (demoConfig.enabled) {
      console.log("Demo mode enabled — Azure usage limits are active.");
    }
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
