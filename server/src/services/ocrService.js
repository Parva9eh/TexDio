import fs from "fs/promises";
import { AppError } from "../middleware/errorHandler.js";
import {
  PublicMessages,
  mapOcrError,
  mapServiceConfigError,
} from "../utils/userErrors.js";

const API_VERSION = process.env.AZURE_VISION_API_VERSION ?? "2023-10-01";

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

function extractTextFromAnalyzeResult(data) {
  const content = data?.readResult?.content;
  if (typeof content === "string" && content.trim()) {
    return content.trim();
  }

  const lines = data?.readResult?.blocks?.flatMap((block) =>
    (block.lines ?? []).map((line) => line.text)
  );

  if (lines?.length) {
    return lines.join("\n").trim();
  }

  return "";
}

function extractTextFromReadV32Result(data) {
  return (data?.analyzeResult?.readResults ?? [])
    .flatMap((page) => page.lines ?? [])
    .map((line) => line.text)
    .join("\n")
    .trim();
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pollReadV32Result(operationLocation, key, maxAttempts = 30) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await sleep(1000);

    const response = await fetch(operationLocation, {
      headers: { "Ocp-Apim-Subscription-Key": key },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new AppError(mapOcrError(response.status, body), 502);
    }

    const data = await response.json();

    if (data.status === "succeeded") {
      const text = extractTextFromReadV32Result(data);
      if (!text) {
        throw new AppError(PublicMessages.NO_TEXT_IN_IMAGE, 422);
      }
      return text;
    }

    if (data.status === "failed") {
      throw new AppError(PublicMessages.OCR_FAILED, 502);
    }
  }

  throw new AppError(PublicMessages.OCR_TIMEOUT, 504);
}

async function startReadV32Analysis({ key, endpoint, init }) {
  const response = await fetch(`${endpoint}/vision/v3.2/read/analyze`, {
    ...init,
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      ...init.headers,
    },
  });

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
  const response = await fetch(`${endpoint}${buildAnalyzeUrl()}`, {
    ...init,
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      ...init.headers,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(mapOcrError(response.status, body), 502);
  }

  const data = await response.json();
  const text = extractTextFromAnalyzeResult(data);

  if (!text) {
    throw new AppError(PublicMessages.NO_TEXT_IN_IMAGE, 422);
  }

  return text;
}

async function extractText({ key, endpoint, init }) {
  if (usesImageAnalysisV4(endpoint)) {
    return analyzeImageV4({ key, endpoint, init });
  }

  return startReadV32Analysis({ key, endpoint, init });
}

export async function extractTextFromImage(filePath) {
  const config = getVisionConfig();
  const imageBuffer = await fs.readFile(filePath);

  return extractText({
    ...config,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: imageBuffer,
    },
  });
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