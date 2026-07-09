import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.resolve(__dirname, "../../storage/preview-cache");
const memory = new Map();

/** Max distinct voice×language previews kept in memory and on disk. */
const MAX_ENTRIES = 48;

function cacheKey(voice, language) {
  return `${language}:${voice}`;
}

function cachePath(key) {
  const safe = key.replace(/[^a-zA-Z0-9:_-]/g, "_");
  return path.join(CACHE_DIR, `${safe}.wav`);
}

async function evictIfNeeded() {
  if (memory.size < MAX_ENTRIES) return;

  // Map insertion order: oldest first
  const oldestKey = memory.keys().next().value;
  if (!oldestKey) return;

  memory.delete(oldestKey);
  try {
    await fs.unlink(cachePath(oldestKey));
  } catch {
    // file may already be gone
  }
}

export async function getCachedVoicePreview(voice, language) {
  const key = cacheKey(voice, language);
  if (memory.has(key)) {
    // Refresh LRU order
    const buffer = memory.get(key);
    memory.delete(key);
    memory.set(key, buffer);
    return buffer;
  }

  try {
    const buffer = await fs.readFile(cachePath(key));
    await evictIfNeeded();
    memory.set(key, buffer);
    return buffer;
  } catch {
    return null;
  }
}

export async function setCachedVoicePreview(voice, language, buffer) {
  const key = cacheKey(voice, language);
  if (memory.has(key)) memory.delete(key);
  await evictIfNeeded();
  memory.set(key, buffer);
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(cachePath(key), buffer);
}

/** Test helper */
export function clearPreviewCacheMemory() {
  memory.clear();
}

export function getPreviewCacheSize() {
  return memory.size;
}

export { MAX_ENTRIES as PREVIEW_CACHE_MAX_ENTRIES };
