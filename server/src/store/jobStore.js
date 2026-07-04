import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { v4 as uuidv4 } from "uuid";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORAGE_ROOT = path.resolve(__dirname, "../../storage/jobs");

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
  const id = uuidv4();
  const job = {
    id,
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