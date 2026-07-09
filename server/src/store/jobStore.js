import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../middleware/errorHandler.js";
import { demoConfig } from "../config/demo.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORAGE_ROOT = process.env.STORAGE_ROOT
  ? path.resolve(process.env.STORAGE_ROOT)
  : path.resolve(__dirname, "../../storage/jobs");

const jobs = new Map();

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

export async function createJob({ sourceType, sourceValue }) {
  if (demoConfig.enabled && jobs.size >= demoConfig.maxStoredJobs) {
    // Opportunistic purge before rejecting at capacity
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
  return job;
}

export function getJob(id) {
  return jobs.get(id) ?? null;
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

export async function updateJob(id, updates) {
  const job = jobs.get(id);
  if (!job) return null;

  const updated = {
    ...job,
    ...updates,
    // Never allow callers to wipe ownerToken accidentally
    ownerToken: updates.ownerToken === undefined ? job.ownerToken : updates.ownerToken,
    updatedAt: new Date().toISOString(),
  };
  jobs.set(id, updated);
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
  return path.join(STORAGE_ROOT, id, "audio.wav");
}

export function getSpeechCachePath(id) {
  return path.join(STORAGE_ROOT, id, "speech-cache.wav");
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

  return removed;
}
