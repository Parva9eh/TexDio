import fs from "fs/promises";
import { AppError } from "../middleware/errorHandler.js";

function getSpeechConfig() {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;

  if (!key || !region) {
    throw new AppError(
      "Azure Speech is not configured. Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in server/.env",
      503
    );
  }

  return { key, region };
}

async function getAccessToken(key, region) {
  const response = await fetch(
    `https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
    {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": key },
    }
  );

  if (!response.ok) {
    throw new AppError(`Failed to get speech token: ${response.status}`, 502);
  }

  return response.text();
}

function buildSsml(text, voice, language) {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

  return `<speak version="1.0" xml:lang="${language}">
  <voice xml:lang="${language}" name="${voice}">${escaped}</voice>
</speak>`;
}

export async function synthesizeSpeech(text, voice, language, outputPath) {
  const { key, region } = getSpeechConfig();
  const token = await getAccessToken(key, region);
  const ssml = buildSsml(text, voice, language);

  const response = await fetch(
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
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(`TTS failed: ${response.status} ${body}`, 502);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(outputPath, buffer);
}