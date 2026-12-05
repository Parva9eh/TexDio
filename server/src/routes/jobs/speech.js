import { Router } from "express";
import fs from "fs/promises";
import { asyncHandler, AppError } from "../../middleware/errorHandler.js";
import { PublicMessages } from "../../utils/userErrors.js";
import { updateJob, getAudioPath } from "../../store/jobStore.js";
import { synthesizeSpeechBuffer } from "../../services/ttsService.js";
import {
  resolveSpeechText,
  getOrCreateSpeechBuffer,
} from "../../services/jobSpeech.js";
import { VOICE_PREVIEW_TEXT } from "../../config/previewText.js";
import { translateText } from "../../services/translateService.js";
import { createRateLimiter } from "../../middleware/rateLimit.js";
import { demoConfig } from "../../config/demo.js";
import { assertValidVoiceLanguage } from "../../utils/voiceValidation.js";
import {
  getCachedVoicePreview,
  setCachedVoicePreview,
} from "../../utils/previewCache.js";
import { publicJob } from "../../utils/publicJob.js";
import { requireReadyJob } from "../../middleware/requireJob.js";
import { getAudioFormat } from "../../config/audio.js";

const router = Router({ mergeParams: true });
const HOUR = 60 * 60 * 1000;

const ttsLimiter = createRateLimiter({
  windowMs: HOUR,
  max: demoConfig.enabled ? demoConfig.maxTtsPerHour : 80,
  scope: "tts",
  message:
    "Audio generation limit reached for this hour. Please try again later.",
});

router.post(
  "/speech",
  ttsLimiter,
  requireReadyJob({ headerOnly: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
    const { voice, language } = assertValidVoiceLanguage(
      req.body.voice,
      req.body.language
    );

    const text = await resolveSpeechText(job, language);
    const { buffer, reused } = await getOrCreateSpeechBuffer(
      job,
      text,
      voice,
      language
    );

    await fs.writeFile(getAudioPath(job.id), buffer);

    const updated = await updateJob(job.id, {
      voice,
      targetLanguage: language,
      audioReady: true,
    });

    res.json({ ...publicJob(updated), reusedCache: reused });
  })
);

router.post(
  "/speech/preview",
  ttsLimiter,
  requireReadyJob({ headerOnly: true }),
  asyncHandler(async (req, res) => {
    if (demoConfig.enabled && demoConfig.disableVoicePreviewApi) {
      throw new AppError(
        "Live voice preview is disabled in this demo. Use the bundled sample player instead.",
        403
      );
    }

    const { voice, language } = assertValidVoiceLanguage(
      req.body.voice,
      req.body.language
    );

    const format = getAudioFormat();
    const cached = await getCachedVoicePreview(voice, language);
    if (cached) {
      res.setHeader("Content-Type", format.mime);
      res.setHeader(
        "Content-Disposition",
        `inline; filename="voice-preview.${format.ext}"`
      );
      res.setHeader("X-Speech-Cache", "reused");
      return res.send(cached);
    }

    let previewText = VOICE_PREVIEW_TEXT;
    const isEnglish = language.toLowerCase().startsWith("en");

    if (!isEnglish) {
      previewText = await translateText(VOICE_PREVIEW_TEXT, language);
    }

    const buffer = await synthesizeSpeechBuffer(previewText, voice, language);
    await setCachedVoicePreview(voice, language, buffer);

    res.setHeader("Content-Type", format.mime);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="voice-preview.${format.ext}"`
    );
    res.send(buffer);
  })
);

router.post(
  "/speech/listen",
  ttsLimiter,
  requireReadyJob({ headerOnly: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
    const { voice, language } = assertValidVoiceLanguage(
      req.body.voice,
      req.body.language
    );

    const text = await resolveSpeechText(job, language);
    const { buffer, reused } = await getOrCreateSpeechBuffer(
      job,
      text,
      voice,
      language
    );

    const format = getAudioFormat();
    res.setHeader("Content-Type", format.mime);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="listen.${format.ext}"`
    );
    res.setHeader("X-Speech-Cache", reused ? "reused" : "fresh");
    res.send(buffer);
  })
);

router.post(
  "/speech/word",
  ttsLimiter,
  requireReadyJob({ headerOnly: true }),
  asyncHandler(async (req, res) => {
    if (demoConfig.enabled && demoConfig.disableWordTts) {
      throw new AppError(
        "Word pronunciation is disabled in this public demo.",
        403
      );
    }

    const { voice, language } = assertValidVoiceLanguage(
      req.body.voice,
      req.body.language
    );

    const { word } = req.body;
    if (!word || typeof word !== "string" || !word.trim()) {
      throw new AppError("Please provide a word to pronounce.", 400);
    }

    const trimmedWord = word.trim().slice(0, 40);
    const buffer = await synthesizeSpeechBuffer(trimmedWord, voice, language);
    const format = getAudioFormat();

    res.setHeader("Content-Type", format.mime);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="word.${format.ext}"`
    );
    res.send(buffer);
  })
);

export default router;
