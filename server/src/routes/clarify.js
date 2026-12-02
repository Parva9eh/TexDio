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

async function readUploadBuffer(file) {
  if (Buffer.isBuffer(file?.data) && file.data.length > 0) return file.data;
  if (typeof file?.tempFilePath === "string" && file.tempFilePath) {
    return fs.readFile(file.tempFilePath);
  }
  throw new AppError("Please choose an image to upload.", 400);
}

router.post(
  "/",
  clarifyLimiter,
  asyncHandler(async (req, res) => {
    const language = parseClarifyLanguage(req.body?.language);
    const file = req.files?.file;

    let text;
    if (file) {
      assertAllowedImageUpload(file);
      const image = await prepareClarifyImage(await readUploadBuffer(file));
      const ocr = await extractTextFromBuffer(image);
      text = ocr.text;
    } else if (typeof req.body?.text === "string") {
      text = req.body.text;
    } else {
      throw new AppError("Add a photo of the letter, or paste its text.", 400);
    }

    const result = await clarifyText({ text, language });
    res.json(result);
  })
);

export default router;
