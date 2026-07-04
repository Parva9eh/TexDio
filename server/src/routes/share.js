import { Router } from "express";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { PublicMessages } from "../utils/userErrors.js";
import { getJobByShareToken } from "../store/jobStore.js";
import { getLanguageDisplayName } from "../utils/languageNames.js";

const router = Router();

router.get(
  "/:token",
  asyncHandler(async (req, res) => {
    const job = getJobByShareToken(req.params.token);
    if (!job) {
      throw new AppError("This share link is invalid or has expired.", 404);
    }

    res.json({
      id: job.id,
      text: job.text,
      translatedText: job.translatedText,
      detectedLanguageName: getLanguageDisplayName(job.detectedLanguage),
      audioReady: job.audioReady,
      createdAt: job.createdAt,
    });
  })
);

export default router;