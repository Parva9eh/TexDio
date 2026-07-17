/**
 * Preferred regional locale when Azure/Translator only returns a primary tag
 * (e.g. "es" → "es-ES"). Keys are lowercase ISO 639-1 (or zh).
 */
const PREFERRED_LOCALE = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  it: "it-IT",
  pt: "pt-BR",
  zh: "zh-CN",
  ja: "ja-JP",
  ko: "ko-KR",
  ar: "ar-SA",
  fa: "fa-IR",
};

/**
 * Map a detected language code to a voice locale from the available list.
 *
 * @param {string | null | undefined} detected  e.g. "es", "en", "zh-Hans", "fa-IR"
 * @param {string[]} locales  e.g. ["en-US", "es-ES", ...]
 * @param {string} [fallback="en-US"]
 * @returns {string}
 */
export function localeFromDetected(detected, locales, fallback = "en-US") {
  if (!locales?.length) return fallback;
  if (!detected || typeof detected !== "string") return fallback;

  const raw = detected.trim();
  if (!raw) return fallback;

  const lower = raw.toLowerCase();
  const exact = locales.find((l) => l.toLowerCase() === lower);
  if (exact) return exact;

  // zh-Hans / zh-Hant → zh
  const primary = lower.split("-")[0];
  const preferred = PREFERRED_LOCALE[primary];
  if (preferred) {
    const hit = locales.find((l) => l.toLowerCase() === preferred.toLowerCase());
    if (hit) return hit;
  }

  const byPrimary = locales.find((l) => {
    const ll = l.toLowerCase();
    return ll === primary || ll.startsWith(`${primary}-`);
  });
  return byPrimary ?? fallback;
}

/**
 * Best output locale for a job: existing target, then detected, then fallback.
 */
export function outputLocaleForJob(job, locales, fallback = "en-US") {
  if (!locales?.length) return fallback;

  if (job?.targetLanguage) {
    const t = String(job.targetLanguage);
    if (locales.includes(t)) return t;
    const mapped = localeFromDetected(t, locales, null);
    if (mapped) return mapped;
  }

  return localeFromDetected(job?.detectedLanguage, locales, fallback);
}
