import { v4 as uuidv4 } from "uuid";
import { AppError } from "../middleware/errorHandler.js";
import { azureFetch } from "../utils/azureFetch.js";
import {
  PublicMessages,
  mapServiceConfigError,
  mapTranslateError,
} from "../utils/userErrors.js";

function getTranslatorConfig() {
  const key = process.env.AZURE_TRANSLATOR_KEY;
  const region = process.env.AZURE_TRANSLATOR_REGION ?? "global";

  if (!key) {
    throw new AppError(mapServiceConfigError("translator"), 503);
  }

  return { key, region };
}

export async function translateText(text, targetLanguage) {
  const { key, region } = getTranslatorConfig();
  const locale = targetLanguage.split("-")[0];

  const response = await azureFetch(
    "https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=" +
      encodeURIComponent(locale),
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Ocp-Apim-Subscription-Region": region,
        "Content-Type": "application/json",
        "X-ClientTraceId": uuidv4(),
      },
      body: JSON.stringify([{ text }]),
    },
    PublicMessages.TRANSLATION_UNAVAILABLE
  );

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(mapTranslateError(response.status, body), 502);
  }

  const data = await response.json();
  const translated = data?.[0]?.translations?.[0]?.text;

  if (!translated) {
    throw new AppError(PublicMessages.TRANSLATION_FAILED, 502);
  }

  return translated;
}

export async function detectLanguage(text) {
  const { key, region } = getTranslatorConfig();
  const snippet = text.slice(0, 1000);

  const response = await azureFetch(
    "https://api.cognitive.microsofttranslator.com/detect?api-version=3.0",
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Ocp-Apim-Subscription-Region": region,
        "Content-Type": "application/json",
        "X-ClientTraceId": uuidv4(),
      },
      body: JSON.stringify([{ text: snippet }]),
    },
    PublicMessages.TRANSLATION_UNAVAILABLE
  );

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  return data?.[0]?.language ?? null;
}