import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.resolve(__dirname, "../../storage/preview-cache");
const memory = new Map();

function cacheKey(voice, language) {
  return `${language}:${voice}`;
}

function cachePath(key) {
  const safe = key.replace(/[^a-zA-Z0-9:_-]/g, "_");
  return path.join(CACHE_DIR, `${safe}.wav`);
}

export async function getCachedVoicePreview(voice, language) {
  const key = cacheKey(voice, language);
  if (memory.has(key)) return memory.get(key);

  try {
    const buffer = await fs.readFile(cachePath(key));
    memory.set(key, buffer);
    return buffer;
  } catch {
    return null;
  }
}

export async function setCachedVoicePreview(voice, language, buffer) {
  const key = cacheKey(voice, language);
  memory.set(key, buffer);
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(cachePath(key), buffer);
}