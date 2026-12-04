import fs from "fs/promises";
import { Router } from "express";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { assertAllowedImageUpload } from "../utils/uploadValidation.js";
import { prepareClarifyImage } from "../utils/clarifyImage.js";
import { extractTextFromBuffer } from "../services/ocrService.js";
import {
  clarifyText,
  parseClarifyLanguage,
} from "../services/clarifyService.js";
import { speakExplanation } from "../services/clarifySpeech.js";

const router = Router();
const HOUR = 60 * 60 * 1000;

function clarifyMaxPerHour() {
  const parsed = Number.parseInt(process.env.CLARIFY_MAX_PER_HOUR ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 20;
}

const clarifyLimiter = createRateLimiter({
  windowMs: HOUR,
  max: clarifyMaxPerHour(),
  scope: "clarify",
  message: "Clarify limit reached for this hour. Please try again later.",
});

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

const SPEAK_TEXT_MAX = 8000;

async function readUploadBuffer(file) {
  if (Buffer.isBuffer(file?.data) && file.data.length > 0) return file.data;
  if (typeof file?.tempFilePath === "string" && file.tempFilePath) {
    return fs.readFile(file.tempFilePath);
  }
  throw new AppError("Please choose an image to upload.", 400);
}

router.post(
  "/speak",
  clarifyLimiter,
  asyncHandler(async (req, res) => {
    const language = parseClarifyLanguage(req.body?.language);
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) {
      throw new AppError("There is nothing to read aloud.", 400);
    }
    if (text.length > SPEAK_TEXT_MAX) {
      throw new AppError("That explanation is too long to read aloud.", 400);
    }
    const spoken = await speakExplanation({ text, language });
    res.setHeader("Content-Type", spoken.mime);
    res.setHeader("Cache-Control", "no-store");
    res.send(spoken.audio);
  })
);

router.post(
  "/",
  clarifyLimiter,
  asyncHandler(async (req, res) => {
    const language = parseClarifyLanguage(req.body?.language);
    const file = req.files?.file;
    const stream = wantsStageStream(req);

    let text;
    if (file) {
      assertAllowedImageUpload(file);
      if (stream) {
        beginStages(res);
        writeStage(res, "reading");
      }
      const image = await prepareClarifyImage(await readUploadBuffer(file));
      const ocr = await extractTextFromBuffer(image);
      text = ocr.text;
      if (stream) writeStage(res, "writing");
    } else if (typeof req.body?.text === "string") {
      text = req.body.text;
      if (stream) {
        beginStages(res);
        writeStage(res, "writing");
      }
    } else {
      throw new AppError("Add a photo of the text, or paste it.", 400);
    }

    const result = await clarifyText({ text, language });
    if (stream) {
      res.write(`${JSON.stringify({ result })}\n`);
      res.end();
      return;
    }
    res.json(result);
  })
);

export default router;
