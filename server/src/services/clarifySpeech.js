import { AppError } from "../middleware/errorHandler.js";
import { synthesizeSpeechBuffer } from "./ttsService.js";
import { getAudioFormat } from "../config/audio.js";
import { regions as voiceRegions } from "../config/voices.js";

const GROK_VOICE_ID = "liora";
const SPEECH_TIMEOUT_MS = 60_000;

const GROK_LANGUAGE = {
  "en-us": "en",
  "en-ca": "en",
  "es-es": "es-ES",
  "fr-fr": "fr",
  "de-de": "de",
  "it-it": "it",
  "pt-br": "pt-BR",
  "zh-cn": "zh",
  "ja-jp": "ja",
  "ko-kr": "ko",
  "ar-sa": "ar-SA",
};

const AZURE_VOICE = {
  "fa-ir": { voice: "fa-IR-FaridNeural", locale: "fa-IR" },
};

function azureVoice(language) {
  const wanted = language.toLowerCase();
  if (AZURE_VOICE[wanted]) return AZURE_VOICE[wanted];
  const base = wanted.split("-")[0];
  const female = voiceRegions.filter((entry) => entry.gender === "Female");
  const match =
    female.find((entry) => entry.locale.toLowerCase() === wanted) ||
    female.find((entry) => entry.locale.toLowerCase().startsWith(`${base}-`));
  if (!match) return null;
  return { voice: match.voice, locale: match.locale };
}

export function speechRoute(language) {
  const key = language.toLowerCase();
  const grokLanguage = GROK_LANGUAGE[key];
  if (grokLanguage) return { provider: "grok", language: grokLanguage };
  const voice = azureVoice(language);
  if (voice) return { provider: "azure", ...voice };
  return null;
}

async function speakWithGrok(text, language) {
  const key = process.env.XAI_API_KEY?.trim();
  if (!key) {
    throw new AppError("Read aloud isn't available right now. Please try again later.", 503);
  }

  let response;
  try {
    response = await fetch("https://api.x.ai/v1/tts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        voice_id: GROK_VOICE_ID,
        language,
        text_normalization: true,
      }),
      signal: AbortSignal.timeout(SPEECH_TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err?.name === "TimeoutError" || err?.name === "AbortError";
    console.error(`Clarify speech request failed${timedOut ? " timeout" : ""}`);
    throw new AppError(
      timedOut
        ? "Reading aloud took too long. Please try again."
        : "Read aloud isn't available right now. Please try again.",
      timedOut ? 504 : 502
    );
  }

  if (!response.ok) {
    console.error(`Clarify speech error status=${response.status}`);
    throw new AppError(
      "Read aloud isn't available right now. Please try again.",
      response.status === 429 ? 429 : 502
    );
  }

  const type = response.headers.get("content-type") || "";
  if (!type.includes("audio/")) {
    console.error("Clarify speech returned a response that was not audio");
    throw new AppError("Read aloud isn't available right now. Please try again.", 502);
  }

  return {
    audio: Buffer.from(await response.arrayBuffer()),
    mime: type.split(";")[0],
  };
}

export async function speakExplanation({ text, language }) {
  const route = speechRoute(language);
  if (!route) {
    throw new AppError("Read aloud isn't available for that language.", 400);
  }
  if (route.provider === "grok") {
    return speakWithGrok(text, route.language);
  }
  const audio = await synthesizeSpeechBuffer(text, route.voice, route.locale);
  return { audio, mime: getAudioFormat().mime };
}
