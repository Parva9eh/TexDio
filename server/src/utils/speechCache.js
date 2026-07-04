import crypto from "crypto";
import { prepareTextForSpeech } from "./speechText.js";

export function buildSpeechCacheKey({ text, voice, language }) {
  const normalized = prepareTextForSpeech(text);
  const payload = `${language}|${voice}|${normalized}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}