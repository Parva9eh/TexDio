import fs from "fs/promises";
import {
  updateJob,
  getSpeechCachePath,
  readJobText,
} from "../store/jobStore.js";
import { translateText } from "./translateService.js";
import { synthesizeSpeechBuffer } from "./ttsService.js";
import { buildSpeechCacheKey } from "../utils/speechCache.js";
import { assertTextWithinLimit } from "../utils/textLimits.js";

function isEnglishLocale(language) {
  return language.toLowerCase().startsWith("en");
}

/**
 * Canonical speech text policy: language L implies text suitable for L.
 * Client should not re-implement translation for speech.
 */
export async function resolveSpeechText(job, language) {
  if (
    job.translatedText &&
    job.targetLanguage === language
  ) {
    return assertTextWithinLimit(job.translatedText, "speech text");
  }

  if (isEnglishLocale(language)) {
    const text = assertTextWithinLimit(
      job.text ?? (await readJobText(job.id)),
      "speech text"
    );
    return text;
  }

  if (job.translatedText && job.targetLanguage?.startsWith(language.split("-")[0])) {
    return assertTextWithinLimit(job.translatedText, "speech text");
  }

  const sourceText = assertTextWithinLimit(
    job.text ?? (await readJobText(job.id)),
    "speech text"
  );
  return translateText(sourceText, language);
}

export async function getOrCreateSpeechBuffer(job, text, voice, language) {
  const cacheKey = buildSpeechCacheKey({ text, voice, language });
  const cachePath = getSpeechCachePath(job.id);

  if (job.speechCacheKey === cacheKey) {
    try {
      await fs.access(cachePath);
      const buffer = await fs.readFile(cachePath);
      return { buffer, cacheKey, reused: true };
    } catch {
      // cache file missing — fall through and regenerate
    }
  }

  const buffer = await synthesizeSpeechBuffer(text, voice, language);
  await fs.writeFile(cachePath, buffer);
  await updateJob(job.id, { speechCacheKey: cacheKey });

  return { buffer, cacheKey, reused: false };
}
