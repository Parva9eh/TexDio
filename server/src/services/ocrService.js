import fs from "fs/promises";
import { AppError } from "../middleware/errorHandler.js";
import { azureFetch } from "../utils/azureFetch.js";
import {
  PublicMessages,
  mapOcrError,
  mapServiceConfigError,
} from "../utils/userErrors.js";

const API_VERSION = process.env.AZURE_VISION_API_VERSION ?? "2023-10-01";
const LOW_CONFIDENCE = 0.85;

function getVisionConfig() {
  const key = process.env.AZURE_VISION_KEY;
  const endpoint = process.env.AZURE_VISION_ENDPOINT;

  if (!key || !endpoint) {
    throw new AppError(mapServiceConfigError("vision"), 503);
  }

  return { key, endpoint: endpoint.replace(/\/$/, "") };
}

function usesImageAnalysisV4(endpoint) {
  return endpoint.includes(".cognitiveservices.azure.com");
}

function buildAnalyzeUrl() {
  const params = new URLSearchParams({
    "api-version": API_VERSION,
    features: "read",
  });
  return `/imageanalysis:analyze?${params}`;
}

function collectWords(lines) {
  return (lines ?? [])
    .flatMap((line) => line.words ?? [])
    .map((word) => ({
      text: word.text ?? word.content ?? "",
      confidence: word.confidence ?? 1,
    }))
    .filter((word) => word.text);
}

function extractFromAnalyzeResult(data) {
  const content = data?.readResult?.content;
  let text = "";
  let words = [];

  if (typeof content === "string" && content.trim()) {
    text = content.trim();
  }

  const lines = data?.readResult?.blocks?.flatMap((block) => block.lines ?? []);
  if (lines?.length) {
    if (!text) {
      text = lines.map((line) => line.text).join("\n").trim();
    }
    words = collectWords(lines);
  }

  return {
    text,
    detectedLanguage: data?.readResult?.language ?? null,
    ocrWords: words,
  };
}

function extractFromReadV32Result(data) {
  const results = data?.analyzeResult?.readResults ?? [];
  const lines = results.flatMap((page) => page.lines ?? []);
  const text = lines.map((line) => line.text).join("\n").trim();
  const detectedLanguage = results.find((page) => page.language)?.language ?? null;

  return {
    text,
    detectedLanguage,
    ocrWords: collectWords(lines),
  };
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pollReadV32Result(operationLocation, key, maxAttempts = 30) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await sleep(1000);

    const response = await azureFetch(
      operationLocation,
      {
        headers: { "Ocp-Apim-Subscription-Key": key },
      },
      PublicMessages.OCR_UNAVAILABLE
    );

    if (!response.ok) {
      const body = await response.text();
      throw new AppError(mapOcrError(response.status, body), 502);
    }

    const data = await response.json();

    if (data.status === "succeeded") {
      const result = extractFromReadV32Result(data);
      if (!result.text) {
        throw new AppError(PublicMessages.NO_TEXT_IN_IMAGE, 422);
      }
      return result;
    }

    if (data.status === "failed") {
      throw new AppError(PublicMessages.OCR_FAILED, 502);
    }
  }

  throw new AppError(PublicMessages.OCR_TIMEOUT, 504);
}

async function startReadV32Analysis({ key, endpoint, init }) {
  const response = await azureFetch(
    `${endpoint}/vision/v3.2/read/analyze`,
    {
      ...init,
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        ...init.headers,
      },
    },
    PublicMessages.OCR_UNAVAILABLE
  );

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(mapOcrError(response.status, body), 502);
  }

  const operationLocation = response.headers.get("Operation-Location");
  if (!operationLocation) {
    throw new AppError(PublicMessages.OCR_UNAVAILABLE, 502);
  }

  return pollReadV32Result(operationLocation, key);
}

async function analyzeImageV4({ key, endpoint, init }) {
  const response = await azureFetch(
    `${endpoint}${buildAnalyzeUrl()}`,
    {
      ...init,
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        ...init.headers,
      },
    },
    PublicMessages.OCR_UNAVAILABLE
  );

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(mapOcrError(response.status, body), 502);
  }

  const data = await response.json();
  const result = extractFromAnalyzeResult(data);

  if (!result.text) {
    throw new AppError(PublicMessages.NO_TEXT_IN_IMAGE, 422);
  }

  return result;
}

async function extractText({ key, endpoint, init }) {
  if (usesImageAnalysisV4(endpoint)) {
    return analyzeImageV4({ key, endpoint, init });
  }

  return startReadV32Analysis({ key, endpoint, init });
}

export { LOW_CONFIDENCE };

export async function extractTextFromBuffer(imageBuffer) {
  const config = getVisionConfig();

  return extractText({
    ...config,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: imageBuffer,
    },
  });
}

export async function extractTextFromImage(filePath) {
  const imageBuffer = await fs.readFile(filePath);
  return extractTextFromBuffer(imageBuffer);
}

export async function extractTextFromUrl(imageUrl) {
  const config = getVisionConfig();

  return extractText({
    ...config,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: imageUrl }),
    },
  });
}