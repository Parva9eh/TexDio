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

function languagePrimary(code) {
  return (code || "").toLowerCase().split("-")[0];
}

function isEnglishLocale(language) {
  return languagePrimary(language) === "en";
}

/**
 * Canonical speech text policy: language L implies text suitable for L.
 * Client should not re-implement translation for speech.
 *
 * If the source text is already in L (detected language matches), return it
 * without calling Translator — important when output language is auto-set
 * from OCR detection for non-English uploads.
 */
export async function resolveSpeechText(job, language) {
  if (
    job.translatedText &&
    job.targetLanguage === language
  ) {
    return assertTextWithinLimit(job.translatedText, "speech text");
  }

  if (job.translatedText && job.targetLanguage?.startsWith(language.split("-")[0])) {
    return assertTextWithinLimit(job.translatedText, "speech text");
  }

  const sourceText = assertTextWithinLimit(
    job.text ?? (await readJobText(job.id)),
    "speech text"
  );

  const targetPrimary = languagePrimary(language);
  const detectedPrimary = languagePrimary(job.detectedLanguage);

  // Already in the requested language (e.g. Spanish OCR + es-ES output)
  if (detectedPrimary && detectedPrimary === targetPrimary) {
    return sourceText;
  }

  // Legacy path: English output with no (or English) detection → original text
  if (isEnglishLocale(language) && (!detectedPrimary || detectedPrimary === "en")) {
    return sourceText;
  }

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
