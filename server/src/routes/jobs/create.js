import { Router } from "express";
import path from "path";
import { asyncHandler, AppError } from "../../middleware/errorHandler.js";
import { PublicMessages } from "../../utils/userErrors.js";
import {
  createJob,
  updateJob,
  writeJobText,
  getJobDir,
  JobStatus,
} from "../../store/jobStore.js";
import { extractTextFromImage, extractTextFromUrl } from "../../services/ocrService.js";
import { detectLanguage } from "../../services/translateService.js";
import { ensureDisplayableImage } from "../../utils/imageDisplay.js";
import { createRateLimiter } from "../../middleware/rateLimit.js";
import { demoConfig } from "../../config/demo.js";
import { assertSafeImageUrl } from "../../utils/urlSafety.js";
import { assertTextWithinLimit } from "../../utils/textLimits.js";
import { assertAllowedImageUpload } from "../../utils/uploadValidation.js";
import { publicJobWithOwner } from "../../utils/publicJob.js";
import { setOwnerCookie } from "../../utils/ownerCookie.js";

const router = Router();
const HOUR = 60 * 60 * 1000;

const ocrLimiter = createRateLimiter({
  windowMs: HOUR,
  max: demoConfig.enabled ? demoConfig.maxOcrPerHour : 60,
  scope: "ocr",
  message:
    "Image processing limit reached for this hour. Try the sample image or come back later.",
});

const translateLimiter = createRateLimiter({
  windowMs: HOUR,
  max: demoConfig.enabled ? demoConfig.maxTranslatePerHour : 100,
  scope: "translate",
  message:
    "Translation limit reached for this hour. Please try again later.",
});

async function resolveDetectedLanguage(text, ocrLanguage) {
  if (ocrLanguage) return ocrLanguage;
  return detectLanguage(text);
}

async function completeOcrJob(jobId, ocrResult, imageFileName = null) {
  const { text, detectedLanguage: ocrLanguage, ocrWords = [] } = ocrResult;
  const detectedLanguage = await resolveDetectedLanguage(text, ocrLanguage);

  await writeJobText(jobId, text);
  return updateJob(jobId, {
    status: JobStatus.READY,
    text,
    detectedLanguage,
    ocrWords,
    imageFileName,
    translatedText: null,
    audioReady: false,
  });
}

function publicErrorMessage(err) {
  return err?.name === "AppError" ? err.message : PublicMessages.GENERIC_RETRY;
}

router.post(
  "/",
  ocrLimiter,
  asyncHandler(async (req, res) => {
    if (!req.files?.file) {
      throw new AppError(PublicMessages.NO_FILE, 400);
    }

    const file = req.files.file;
    assertAllowedImageUpload(file);
    const safeName =
      path.basename(file.name || "upload.jpg").replace(/[^\w.\-()+ ]/g, "_") ||
      "upload.jpg";

    const job = await createJob({
      sourceType: "upload",
      sourceValue: safeName,
    });

    const jobDir = getJobDir(job.id);
    const imagePath = path.join(jobDir, safeName);
    try {
      await file.mv(imagePath);
    } catch {
      throw new AppError(
        "We couldn't save that image. Please try again with a different file.",
        500
      );
    }

    await updateJob(job.id, { status: JobStatus.PROCESSING });

    try {
      const ocrResult = await extractTextFromImage(imagePath);
      const displayFileName = await ensureDisplayableImage(
        jobDir,
        imagePath,
        safeName
      );
      const updated = await completeOcrJob(job.id, ocrResult, displayFileName);
      setOwnerCookie(res, updated.id, updated.ownerToken);
      res.status(201).json(publicJobWithOwner(updated));
    } catch (err) {
      await updateJob(job.id, {
        status: JobStatus.FAILED,
        error: publicErrorMessage(err),
      });
      throw err;
    }
  })
);

router.post(
  "/text",
  translateLimiter,
  asyncHandler(async (req, res) => {
    const { text } = req.body;

    if (typeof text !== "string") {
      throw new AppError("Please enter some text to continue.", 400);
    }

    const trimmed = assertTextWithinLimit(text, "text");
    const job = await createJob({
      sourceType: "paste",
      sourceValue: "pasted-text",
    });

    const detectedLanguage = await detectLanguage(trimmed);
    await writeJobText(job.id, trimmed);

    const updated = await updateJob(job.id, {
      status: JobStatus.READY,
      text: trimmed,
      detectedLanguage,
    });

    setOwnerCookie(res, updated.id, updated.ownerToken);
    res.status(201).json(publicJobWithOwner(updated));
  })
);

router.post(
  "/url",
  ocrLimiter,
  asyncHandler(async (req, res) => {
    if (demoConfig.enabled && demoConfig.disableUrlUpload) {
      throw new AppError(
        "Image URL upload is disabled in this public demo. Please upload a file instead.",
        403
      );
    }

    const { url } = req.body;

    if (!url || typeof url !== "string") {
      throw new AppError(PublicMessages.INVALID_URL, 400);
    }

    const safeUrl = assertSafeImageUrl(url.trim());
    const job = await createJob({ sourceType: "url", sourceValue: safeUrl });
    await updateJob(job.id, { status: JobStatus.PROCESSING });

    try {
      const ocrResult = await extractTextFromUrl(safeUrl);
      const updated = await completeOcrJob(job.id, ocrResult);
      setOwnerCookie(res, updated.id, updated.ownerToken);
      res.status(201).json(publicJobWithOwner(updated));
    } catch (err) {
      await updateJob(job.id, {
        status: JobStatus.FAILED,
        error: publicErrorMessage(err),
      });
      throw err;
    }
  })
);

export default router;
