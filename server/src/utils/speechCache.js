import crypto from "crypto";
import { prepareTextForSpeech } from "./speechText.js";
import { getAudioFormat } from "../config/audio.js";

export function buildSpeechCacheKey({ text, voice, language }) {
  const normalized = prepareTextForSpeech(text);
  const format = getAudioFormat().ext;
  const payload = `${language}|${voice}|${format}|${normalized}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}
