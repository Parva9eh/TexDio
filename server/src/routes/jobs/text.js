import { Router } from "express";
import { asyncHandler, AppError } from "../../middleware/errorHandler.js";
import { PublicMessages } from "../../utils/userErrors.js";
import {
  updateJob,
  writeJobText,
  readJobText,
  clearSpeechCache,
  JobStatus,
} from "../../store/jobStore.js";
import { translateText } from "../../services/translateService.js";
import { createRateLimiter } from "../../middleware/rateLimit.js";
import { demoConfig } from "../../config/demo.js";
import { assertTextWithinLimit } from "../../utils/textLimits.js";
import { isAllowedLocale } from "../../utils/voiceValidation.js";
import { publicJob } from "../../utils/publicJob.js";
import { requireJob } from "../../middleware/requireJob.js";

const router = Router({ mergeParams: true });
const HOUR = 60 * 60 * 1000;

const translateLimiter = createRateLimiter({
  windowMs: HOUR,
  max: demoConfig.enabled ? demoConfig.maxTranslatePerHour : 100,
  scope: "translate",
  message:
    "Translation limit reached for this hour. Please try again later.",
});

router.patch(
  "/text",
  requireJob({ owner: true, headerOnly: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.TEXT_NOT_AVAILABLE, 404);
    }

    const { text } = req.body;
    if (typeof text !== "string") {
      throw new AppError("Please enter some text before saving.", 400);
    }

    const trimmed = assertTextWithinLimit(text, "text");
    await writeJobText(job.id, trimmed);
    await clearSpeechCache(job.id);
    const updated = await updateJob(job.id, {
      text: trimmed,
      translatedText: null,
      targetLanguage: null,
      audioReady: false,
    });

    res.json(publicJob(updated));
  })
);

router.post(
  "/translate",
  translateLimiter,
  requireJob({
    ready: true,
    owner: true,
    headerOnly: true,
    readyMessage: PublicMessages.JOB_NOT_READY_TRANSLATE,
  }),
  asyncHandler(async (req, res) => {
    const job = req.job;
    const { language } = req.body;
    if (!language) throw new AppError(PublicMessages.LANGUAGE_REQUIRED, 400);
    if (!isAllowedLocale(language)) {
      throw new AppError("Please choose a supported language.", 400);
    }

    if (job.translatedText && job.targetLanguage === language) {
      return res.json(publicJob(job));
    }

    const sourceText = assertTextWithinLimit(
      job.text ?? (await readJobText(job.id)),
      "text"
    );

    const targetPrimary = String(language).toLowerCase().split("-")[0];
    const detectedPrimary = (job.detectedLanguage || "")
      .toLowerCase()
      .split("-")[0];

    // Same language as source — clear any prior translation and return original
    if (detectedPrimary && detectedPrimary === targetPrimary) {
      await clearSpeechCache(job.id);
      const updated = await updateJob(job.id, {
        translatedText: null,
        targetLanguage: null,
        audioReady: false,
      });
      return res.json(publicJob(updated));
    }

    const translated = await translateText(sourceText, language);
    await writeJobText(job.id, translated, "translated.txt");
    await clearSpeechCache(job.id);

    const updated = await updateJob(job.id, {
      translatedText: translated,
      targetLanguage: language,
      audioReady: false,
    });

    res.json(publicJob(updated));
  })
);

export default router;
