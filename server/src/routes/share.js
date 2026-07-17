import { Router } from "express";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { getJobByShareToken, getAudioPath } from "../store/jobStore.js";
import { getLanguageDisplayName } from "../utils/languageNames.js";
import { sendLocalFile } from "../utils/sendFile.js";
import { getAudioFormat } from "../config/audio.js";

const router = Router();

router.get(
  "/:token",
  asyncHandler(async (req, res) => {
    const job = await getJobByShareToken(req.params.token);
    if (!job) {
      throw new AppError("This share link is invalid or has expired.", 404);
    }

    res.json({
      id: job.id,
      text: job.text,
      translatedText: job.translatedText,
      detectedLanguageName: getLanguageDisplayName(job.detectedLanguage),
      audioReady: job.audioReady,
      audioUrl: job.audioReady ? `/api/share/${req.params.token}/audio` : null,
      createdAt: job.createdAt,
    });
  })
);

/** Public audio for shared links (bound to share token, not owner credentials). */
router.get(
  "/:token/audio",
  asyncHandler(async (req, res) => {
    const job = await getJobByShareToken(req.params.token);
    if (!job) {
      throw new AppError("This share link is invalid or has expired.", 404);
    }
    if (!job.audioReady) {
      throw new AppError("Audio isn't available for this share link.", 404);
    }

    const format = getAudioFormat();
    sendLocalFile(res, getAudioPath(job.id), {
      contentType: format.mime,
      disposition: `inline; filename="texdio-shared-audio.${format.ext}"`,
      notFoundMessage: "Audio file not found.",
    });
  })
);

export default router;
