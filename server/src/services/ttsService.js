import fs from "fs/promises";
import { AppError } from "../middleware/errorHandler.js";
import { azureFetch } from "../utils/azureFetch.js";
import { prepareTextForSpeech } from "../utils/speechText.js";
import {
  PublicMessages,
  mapServiceConfigError,
  mapTtsError,
} from "../utils/userErrors.js";

/** Azure STS tokens are valid ~10 minutes; refresh early to avoid edge failures. */
const TOKEN_TTL_MS = 9 * 60 * 1000;

/** @type {{ key: string, region: string, token: string, expiresAt: number } | null} */
let tokenCache = null;

function getSpeechConfig() {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;

  if (!key || !region) {
    throw new AppError(mapServiceConfigError("speech"), 503);
  }

  return { key, region };
}

async function getAccessToken(key, region) {
  if (
    tokenCache &&
    tokenCache.key === key &&
    tokenCache.region === region &&
    Date.now() < tokenCache.expiresAt
  ) {
    return tokenCache.token;
  }

  const response = await azureFetch(
    `https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
    {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": key },
    },
    PublicMessages.SPEECH_UNAVAILABLE
  );

  if (!response.ok) {
    throw new AppError(PublicMessages.SPEECH_UNAVAILABLE, 502);
  }

  const token = await response.text();
  tokenCache = {
    key,
    region,
    token,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  };
  return token;
}

/** Test helper — clear cached STS token. */
export function clearSpeechTokenCache() {
  tokenCache = null;
}

function escapeXml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildSsml(text, voice, language) {
  // voice/language must already be allowlisted by assertValidVoiceLanguage
  const escaped = escapeXml(text);
  const safeLang = escapeXml(language);
  const safeVoice = escapeXml(voice);

  return `<speak version="1.0" xml:lang="${safeLang}">
  <voice xml:lang="${safeLang}" name="${safeVoice}">${escaped}</voice>
</speak>`;
}

export async function synthesizeSpeechBuffer(text, voice, language) {
  const { key, region } = getSpeechConfig();
  const token = await getAccessToken(key, region);
  const normalized = prepareTextForSpeech(text);
  const ssml = buildSsml(normalized, voice, language);

  const response = await azureFetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm",
        "User-Agent": "TexDio",
      },
      body: ssml,
    },
    PublicMessages.SPEECH_UNAVAILABLE
  );

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(mapTtsError(response.status, body), 502);
  }

  return Buffer.from(await response.arrayBuffer());
}

export async function synthesizeSpeech(text, voice, language, outputPath) {
  const buffer = await synthesizeSpeechBuffer(text, voice, language);
  await fs.writeFile(outputPath, buffer);
}
