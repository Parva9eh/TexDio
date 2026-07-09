import { regions } from "../config/voices.js";
import { AppError } from "../middleware/errorHandler.js";
import { PublicMessages } from "./userErrors.js";

const ALLOWED_VOICES = new Map(
  regions.map((entry) => [entry.voice, entry.locale])
);
const ALLOWED_LOCALES = new Set(regions.map((entry) => entry.locale));

/**
 * Ensure voice + language are from the configured allowlist and match each other.
 * Prevents SSML attribute injection and arbitrary Azure TTS usage.
 */
export function assertValidVoiceLanguage(voice, language) {
  if (!voice || !language || typeof voice !== "string" || typeof language !== "string") {
    throw new AppError(PublicMessages.VOICE_REQUIRED, 400);
  }

  const trimmedVoice = voice.trim();
  const trimmedLanguage = language.trim();

  if (!ALLOWED_VOICES.has(trimmedVoice)) {
    throw new AppError("Please choose a supported voice.", 400);
  }

  if (!ALLOWED_LOCALES.has(trimmedLanguage)) {
    throw new AppError("Please choose a supported language.", 400);
  }

  const expectedLocale = ALLOWED_VOICES.get(trimmedVoice);
  if (expectedLocale !== trimmedLanguage) {
    throw new AppError("That voice is not available for the selected language.", 400);
  }

  return { voice: trimmedVoice, language: trimmedLanguage };
}

export function isAllowedLocale(language) {
  return typeof language === "string" && ALLOWED_LOCALES.has(language.trim());
}

export function isAllowedVoice(voice) {
  return typeof voice === "string" && ALLOWED_VOICES.has(voice.trim());
}
