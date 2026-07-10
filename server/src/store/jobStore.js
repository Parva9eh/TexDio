import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../middleware/errorHandler.js";
import { demoConfig } from "../config/demo.js";
import { getAudioFileName, getAudioFormat } from "../config/audio.js";
import { getRedis } from "../utils/redisClient.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORAGE_ROOT = process.env.STORAGE_ROOT
  ? path.resolve(process.env.STORAGE_ROOT)
  : path.resolve(__dirname, "../../storage/jobs");

const jobs = new Map();
const META_FILE = "job.json";

export const JobStatus = {
  PENDING: "pending",
  PROCESSING: "processing",
  READY: "ready",
  FAILED: "failed",
};

async function ensureJobDir(jobId) {
  const dir = path.join(STORAGE_ROOT, jobId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

function metaPath(jobId) {
  return path.join(STORAGE_ROOT, jobId, META_FILE);
}

/** Persist job metadata so restarts can restore sessions. */
async function persistJob(job) {
  try {
    const dir = await ensureJobDir(job.id);
    await fs.writeFile(
      path.join(dir, META_FILE),
      JSON.stringify(job, null, 0),
      "utf8"
    );
  } catch (err) {
    console.error("Failed to persist job metadata:", err.message);
  }

  // Optional multi-instance index when Redis is available (disk files still primary)
  try {
    const redis = await getRedis();
    if (redis) {
      const ttlSec = Math.max(60, demoConfig.jobTtlHours * 3600);
      await redis.set(`texdio:job:${job.id}`, JSON.stringify(job), {
        EX: ttlSec,
      });
      if (job.shareToken) {
        await redis.set(`texdio:share:${job.shareToken}`, job.id, {
          EX: ttlSec,
        });
      }
    }
  } catch {
    // ignore redis index failures
  }
}

/**
 * Load jobs from disk into memory (call once at server start).
 * Skips expired metadata.
 */
export async function loadJobsFromDisk() {
  let loaded = 0;
  try {
    await fs.mkdir(STORAGE_ROOT, { recursive: true });
    const entries = await fs.readdir(STORAGE_ROOT, { withFileTypes: true });
    const maxAgeMs = demoConfig.jobTtlHours * 60 * 60 * 1000;
    const cutoff = Date.now() - maxAgeMs;

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const id = entry.name;
      try {
        const raw = await fs.readFile(metaPath(id), "utf8");
        const job = JSON.parse(raw);
        if (!job?.id || job.id !== id) continue;

        const updatedAt = Date.parse(job.updatedAt ?? job.createdAt);
        if (Number.isFinite(updatedAt) && updatedAt < cutoff) {
          await fs.rm(path.join(STORAGE_ROOT, id), {
            recursive: true,
            force: true,
          }).catch(() => {});
          continue;
        }

        jobs.set(id, job);
        loaded += 1;
      } catch {
        // missing or corrupt meta — leave files for purge
      }
    }
  } catch (err) {
    console.error("Job restore failed:", err.message);
  }
  return loaded;
}

export async function createJob({ sourceType, sourceValue }) {
  if (demoConfig.enabled && jobs.size >= demoConfig.maxStoredJobs) {
    await purgeExpiredJobs();
    if (jobs.size >= demoConfig.maxStoredJobs) {
      throw new AppError(
        "This demo is at capacity right now. Please try again in a little while.",
        503
      );
    }
  }

  const id = uuidv4();
  const ownerToken = crypto.randomBytes(24).toString("hex");
  const job = {
    id,
    ownerToken,
    sourceType,
    sourceValue,
    status: JobStatus.PENDING,
    text: null,
    detectedLanguage: null,
    ocrWords: [],
    imageFileName: null,
    shareToken: null,
    shareExpiresAt: null,
    translatedText: null,
    targetLanguage: null,
    voice: null,
    audioReady: false,
    speechCacheKey: null,
    error: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  jobs.set(id, job);
  await ensureJobDir(id);
  await persistJob(job);
  return job;
}

export function getJob(id) {
  return jobs.get(id) ?? null;
}

/** Async get — falls back to Redis index when this process has no in-memory copy. */
export async function getJobAsync(id) {
  const local = jobs.get(id);
  if (local) return local;

  try {
    const redis = await getRedis();
    if (!redis) return null;
    const raw = await redis.get(`texdio:job:${id}`);
    if (!raw) return null;
    const job = JSON.parse(raw);
    jobs.set(id, job);
    return job;
  } catch {
    return null;
  }
}

export function getJobByShareToken(token) {
  for (const job of jobs.values()) {
    if (job.shareToken !== token) continue;
    if (job.shareExpiresAt && new Date(job.shareExpiresAt) < new Date()) {
      return null;
    }
    return job;
  }
  return null;
}

export async function getJobByShareTokenAsync(token) {
  const local = getJobByShareToken(token);
  if (local) return local;

  try {
    const redis = await getRedis();
    if (!redis) return null;
    const jobId = await redis.get(`texdio:share:${token}`);
    if (!jobId) return null;
    return getJobAsync(jobId);
  } catch {
    return null;
  }
}

export async function updateJob(id, updates) {
  const job = jobs.get(id);
  if (!job) return null;

  const updated = {
    ...job,
    ...updates,
    ownerToken:
      updates.ownerToken === undefined ? job.ownerToken : updates.ownerToken,
    updatedAt: new Date().toISOString(),
  };
  jobs.set(id, updated);
  await persistJob(updated);
  return updated;
}

export function getJobDir(id) {
  return path.join(STORAGE_ROOT, id);
}

export async function writeJobText(id, text, filename = "text.txt") {
  const dir = await ensureJobDir(id);
  const filePath = path.join(dir, filename);
  await fs.writeFile(filePath, text, "utf8");
  return filePath;
}

export async function readJobText(id, filename = "text.txt") {
  const filePath = path.join(STORAGE_ROOT, id, filename);
  return fs.readFile(filePath, "utf8");
}

export function getAudioPath(id) {
  return path.join(STORAGE_ROOT, id, getAudioFileName());
}

export function getSpeechCachePath(id) {
  const { ext } = getAudioFormat();
  return path.join(STORAGE_ROOT, id, `speech-cache.${ext}`);
}

export async function clearSpeechCache(id) {
  try {
    await fs.unlink(getSpeechCachePath(id));
  } catch {
    // cache file may not exist
  }
  return updateJob(id, { speechCacheKey: null });
}

export async function purgeExpiredJobs(maxAgeHours = demoConfig.jobTtlHours) {
  const cutoff = Date.now() - maxAgeHours * 60 * 60 * 1000;
  let removed = 0;

  for (const [id, job] of jobs.entries()) {
    const updatedAt = Date.parse(job.updatedAt ?? job.createdAt);
    if (!Number.isFinite(updatedAt) || updatedAt >= cutoff) continue;

    jobs.delete(id);
    removed += 1;
    await fs.rm(getJobDir(id), { recursive: true, force: true }).catch(() => {});
  }

  // Also remove orphan directories without in-memory jobs past TTL
  try {
    const entries = await fs.readdir(STORAGE_ROOT, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || jobs.has(entry.name)) continue;
      const dir = path.join(STORAGE_ROOT, entry.name);
      try {
        const raw = await fs.readFile(path.join(dir, META_FILE), "utf8");
        const meta = JSON.parse(raw);
        const updatedAt = Date.parse(meta.updatedAt ?? meta.createdAt);
        if (!Number.isFinite(updatedAt) || updatedAt < cutoff) {
          await fs.rm(dir, { recursive: true, force: true });
          removed += 1;
        }
      } catch {
        // no meta — leave alone unless empty of interest
      }
    }
  } catch {
    // storage missing
  }

  return removed;
}
