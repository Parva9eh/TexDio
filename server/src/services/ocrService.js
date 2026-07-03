import fs from "fs/promises";
import { AppError } from "../middleware/errorHandler.js";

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

function extractTextFromOcrResult(data) {
  if (!data?.analyzeResult?.readResults) {
    return "";
  }

  return data.analyzeResult.readResults
    .flatMap((page) => page.lines ?? [])
    .map((line) => line.text)
    .join("\n")
    .trim();
}

export async function extractTextFromImage(filePath) {
  const { key, endpoint } = getVisionConfig();
  const imageBuffer = await fs.readFile(filePath);

  const response = await fetch(`${endpoint}/vision/v3.2/read/analyze`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/octet-stream",
    },
    body: imageBuffer,
  });

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(`OCR request failed: ${response.status} ${body}`, 502);
  }

  const operationLocation = response.headers.get("Operation-Location");
  if (!operationLocation) {
    throw new AppError("OCR did not return an operation location", 502);
  }

  return pollReadResult(operationLocation, key);
}

export async function extractTextFromUrl(imageUrl) {
  const { key, endpoint } = getVisionConfig();

  const response = await fetch(`${endpoint}/vision/v3.2/read/analyze`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url: imageUrl }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new AppError(`OCR request failed: ${response.status} ${body}`, 502);
  }

  const operationLocation = response.headers.get("Operation-Location");
  if (!operationLocation) {
    throw new AppError("OCR did not return an operation location", 502);
  }

  return pollReadResult(operationLocation, key);
}

async function pollReadResult(operationLocation, key, maxAttempts = 30) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await sleep(1000);

    const response = await fetch(operationLocation, {
      headers: { "Ocp-Apim-Subscription-Key": key },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new AppError(`OCR poll failed: ${response.status} ${body}`, 502);
    }

    const data = await response.json();

    if (data.status === "succeeded") {
      const text = extractTextFromOcrResult(data);
      if (!text) {
        throw new AppError("No text found in the image", 422);
      }
      return text;
    }

    if (data.status === "failed") {
      throw new AppError("OCR processing failed", 502);
    }
  }

  throw new AppError("OCR timed out", 504);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}