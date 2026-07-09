import { getLanguageDisplayName } from "./languageNames.js";

/**
 * Safe job projection for API responses.
 * Never includes ownerToken or shareToken — those are returned only from
 * create and share endpoints respectively.
 */
export function publicJob(job) {
  return {
    id: job.id,
    status: job.status,
    sourceType: job.sourceType,
    text: job.text,
    detectedLanguage: job.detectedLanguage,
    detectedLanguageName: getLanguageDisplayName(job.detectedLanguage),
    ocrWords: job.ocrWords ?? [],
    hasImage: Boolean(job.imageFileName),
    imageUrl: job.imageFileName ? `/api/jobs/${job.id}/image` : null,
    translatedText: job.translatedText,
    targetLanguage: job.targetLanguage,
    voice: job.voice,
    audioReady: job.audioReady,
    error: job.error,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

/** Create responses include ownerToken once so the client can authenticate later. */
export function publicJobWithOwner(job) {
  return {
    ...publicJob(job),
    ownerToken: job.ownerToken,
  };
}
