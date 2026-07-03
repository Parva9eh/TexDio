import fs from "fs/promises";
import { AppError } from "../middleware/errorHandler.js";

const API_VERSION = process.env.AZURE_VISION_API_VERSION ?? "2023-10-01";

function getVisionConfig() {
  const key = process.env.AZURE_VISION_KEY;
  const endpoint = process.env.AZURE_VISION_ENDPOINT;

  if (!key || !endpoint) {
    throw new AppError(
      "Azure Vision is not configured. Set AZURE_VISION_KEY and AZURE_VISION_ENDPOINT in server/.env",
      503
    );
  }

  return { key, endpoint: endpoint.replace(/\/$/, "") };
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

async function analyzeImage({ key, endpoint, init }) {
  const response = await fetch(`${endpoint}${buildAnalyzeUrl()}`, {
    ...init,
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      ...init.headers,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(`OCR request failed: ${response.status} ${body}`, 502);
  }

  const data = await response.json();
  const text = extractTextFromAnalyzeResult(data);

  if (!text) {
    throw new AppError("No text found in the image", 422);
  }

  return text;
}

export async function extractTextFromImage(filePath) {
  const config = getVisionConfig();
  const imageBuffer = await fs.readFile(filePath);

  return analyzeImage({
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

  return analyzeImage({
    ...config,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: imageUrl }),
    },
  });
}