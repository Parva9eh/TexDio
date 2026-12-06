import fs from "fs/promises";
import { Router } from "express";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { consumeWindow, createRateLimiter } from "../middleware/rateLimit.js";
import { assertAllowedImageUpload } from "../utils/uploadValidation.js";
import { prepareClarifyImage } from "../utils/clarifyImage.js";
import { extractTextFromBuffer } from "../services/ocrService.js";
import {
  CLARIFY_TEXT_MAX,
  clarifyText,
  parseClarifyLanguage,
} from "../services/clarifyService.js";
import { speakExplanation } from "../services/clarifySpeech.js";

const router = Router();
const HOUR = 60 * 60 * 1000;
const MAX_IMAGES_IN_FLIGHT = 2;

function positiveInt(name) {
  const parsed = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function clarifyMaxPerHour() {
  return positiveInt("CLARIFY_MAX_PER_HOUR") ?? 20;
}

function speakMaxPerHour() {
  return positiveInt("CLARIFY_SPEAK_MAX_PER_HOUR") ?? clarifyMaxPerHour();
}

export const clarifyGuard = createRateLimiter({
  windowMs: HOUR,
  max: clarifyMaxPerHour(),
  scope: "clarify",
  failClosed: true,
  message: "Clarify limit reached for this hour. Please try again later.",
});

export const speakGuard = createRateLimiter({
  windowMs: HOUR,
  max: speakMaxPerHour(),
  scope: "clarify-speak",
  failClosed: true,
  message: "Listen limit reached for this hour. Please try again later.",
});

function msUntilUtcMidnight() {
  const now = Date.now();
  const next = Date.UTC(
    new Date(now).getUTCFullYear(),
    new Date(now).getUTCMonth(),
    new Date(now).getUTCDate() + 1
  );
  return Math.max(1, next - now);
}

/** Counts a request that is about to call xAI or Azure. Validation failures do not. */
async function assertDailyBudget() {
  const max = positiveInt("CLARIFY_DAILY_MAX");
  if (max == null) return;

  let count;
  try {
    const hit = await consumeWindow(
      `clarify-daily:${new Date().toISOString().slice(0, 10)}`,
      msUntilUtcMidnight()
    );
    count = hit.count;
  } catch (err) {
    console.error("Clarify daily limit error:", err.message);
    throw new AppError(
      "Clarify is temporarily unavailable. Please try again later.",
      503
    );
  }

  if (count > max) {
    throw new AppError(
      "The daily limit has been reached. Please try again tomorrow.",
      503
    );
  }
}

let imagesInFlight = 0;
const imageWaiters = [];

function withImageSlot(work) {
  return new Promise((resolve, reject) => {
    const run = () => {
      imagesInFlight += 1;
      Promise.resolve()
        .then(work)
        .then(resolve, reject)
        .finally(() => {
          imagesInFlight -= 1;
          const next = imageWaiters.shift();
          if (next) next();
        });
    };
    if (imagesInFlight >= MAX_IMAGES_IN_FLIGHT) imageWaiters.push(run);
    else run();
  });
}

function wantsStageStream(req) {
  return (req.get("Accept") || "").includes("application/x-ndjson");
}

function beginStages(res) {
  res.status(200);
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.flushHeaders();
}

function writeStage(res, stage) {
  res.write(`${JSON.stringify({ stage })}\n`);
}

const SPEAK_TEXT_MAX = 3000;

async function readUploadBuffer(file) {
  if (typeof file?.tempFilePath === "string" && file.tempFilePath) {
    try {
      return await fs.readFile(file.tempFilePath);
    } finally {
      await fs.unlink(file.tempFilePath).catch(() => {});
    }
  }
  if (Buffer.isBuffer(file?.data) && file.data.length > 0) return file.data;
  throw new AppError("Please choose an image to upload.", 400);
}

router.post(
  "/speak",
  asyncHandler(async (req, res) => {
    const language = parseClarifyLanguage(req.body?.language);
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) {
      throw new AppError("There is nothing to read aloud.", 400);
    }
    if (text.length > SPEAK_TEXT_MAX) {
      throw new AppError("That explanation is too long to read aloud.", 400);
    }
    await assertDailyBudget();
    const spoken = await speakExplanation({ text, language });
    res.setHeader("Content-Type", spoken.mime);
    res.setHeader("Cache-Control", "no-store");
    res.send(spoken.audio);
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const language = parseClarifyLanguage(req.body?.language);
    const file = req.files?.file;
    const stream = wantsStageStream(req);

    let text;
    if (file) {
      assertAllowedImageUpload(file);
      const image = await withImageSlot(async () =>
        prepareClarifyImage(await readUploadBuffer(file))
      );
      await assertDailyBudget();
      if (stream) {
        beginStages(res);
        writeStage(res, "reading");
      }
      const ocr = await extractTextFromBuffer(image);
      text = ocr.text;
      if (stream) writeStage(res, "writing");
    } else if (typeof req.body?.text === "string") {
      const letter = req.body.text.trim();
      if (!letter) {
        throw new AppError("Add a photo of the text, or paste it.", 400);
      }
      if (letter.length > CLARIFY_TEXT_MAX) {
        throw new AppError(
          `That text is too long. Paste at most ${CLARIFY_TEXT_MAX.toLocaleString()} characters.`,
          413
        );
      }
      text = req.body.text;
      await assertDailyBudget();
      if (stream) {
        beginStages(res);
        writeStage(res, "writing");
      }
    } else {
      throw new AppError("Add a photo of the text, or paste it.", 400);
    }

    const result = await clarifyText({
      text,
      language,
      source: file ? "photo" : "paste",
    });
    if (stream) {
      res.write(`${JSON.stringify({ result })}\n`);
      res.end();
      return;
    }
    res.json(result);
  })
);

export default router;
