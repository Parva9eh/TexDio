import { v4 as uuidv4 } from "uuid";
import { AppError } from "../middleware/errorHandler.js";

function getTranslatorConfig() {
  const key = process.env.AZURE_TRANSLATOR_KEY;
  const region = process.env.AZURE_TRANSLATOR_REGION ?? "global";

  if (!key) {
    throw new AppError(
      "Azure Translator is not configured. Set AZURE_TRANSLATOR_KEY in server/.env",
      503
    );
  }

  return { key, region };
}

export async function translateText(text, targetLanguage) {
  const { key, region } = getTranslatorConfig();
  const locale = targetLanguage.split("-")[0];

  const response = await fetch(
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
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(`Translation failed: ${response.status} ${body}`, 502);
  }

  const data = await response.json();
  const translated = data?.[0]?.translations?.[0]?.text;

  if (!translated) {
    throw new AppError("Translation returned no text", 502);
  }

  return translated;
}