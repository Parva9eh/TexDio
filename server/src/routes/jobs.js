import { Router } from "express";
import fs from "fs/promises";
import path from "path";
import mime from "mime-types";
import crypto from "crypto";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const archiver = require("archiver");
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { PublicMessages } from "../utils/userErrors.js";
import { getLanguageDisplayName } from "../utils/languageNames.js";
import {
  createJob,
  getJob,
  updateJob,
  writeJobText,
  readJobText,
  getJobDir,
  getAudioPath,
  getSpeechCachePath,
  clearSpeechCache,
  JobStatus,
} from "../store/jobStore.js";
import { extractTextFromImage, extractTextFromUrl } from "../services/ocrService.js";
import {
  translateText,
  detectLanguage,
} from "../services/translateService.js";
import { synthesizeSpeechBuffer } from "../services/ttsService.js";
import { VOICE_PREVIEW_TEXT } from "../config/previewText.js";
import { textToSrt } from "../utils/srt.js";
import { buildEpubBuffer } from "../utils/epub.js";
import { buildSpeechCacheKey } from "../utils/speechCache.js";
import { ensureDisplayableImage } from "../utils/imageDisplay.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { demoConfig } from "../config/demo.js";
import { assertSafeImageUrl } from "../utils/urlSafety.js";
import { assertTextWithinLimit } from "../utils/textLimits.js";
import {
  getCachedVoicePreview,
  setCachedVoicePreview,
} from "../utils/previewCache.js";

const router = Router();
const HOUR = 60 * 60 * 1000;

const ocrLimiter = createRateLimiter({
  windowMs: HOUR,
  max: demoConfig.enabled ? demoConfig.maxOcrPerHour : 60,
  scope: "ocr",
  message:
    "Image processing limit reached for this hour. Try the sample image or come back later.",
});

const ttsLimiter = createRateLimiter({
  windowMs: HOUR,
  max: demoConfig.enabled ? demoConfig.maxTtsPerHour : 80,
  scope: "tts",
  message:
    "Audio generation limit reached for this hour. Please try again later.",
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

async function resolveSpeechText(job, language) {
  let text = assertTextWithinLimit(
    job.translatedText ?? job.text ?? (await readJobText(job.id)),
    "speech text"
  );

  if (!language.toLowerCase().startsWith("en") && !job.translatedText) {
    text = await translateText(text, language);
  }

  return text;
}

async function getOrCreateSpeechBuffer(job, text, voice, language) {
  const cacheKey = buildSpeechCacheKey({ text, voice, language });
  const cachePath = getSpeechCachePath(job.id);

  if (job.speechCacheKey === cacheKey) {
    try {
      await fs.access(cachePath);
      const buffer = await fs.readFile(cachePath);
      return { buffer, cacheKey, reused: true };
    } catch {
      // cache file missing — fall through and regenerate
    }
  }

  const buffer = await synthesizeSpeechBuffer(text, voice, language);
  await fs.writeFile(cachePath, buffer);
  await updateJob(job.id, { speechCacheKey: cacheKey });

  return { buffer, cacheKey, reused: false };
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

router.post(
  "/",
  ocrLimiter,
  asyncHandler(async (req, res) => {
    if (!req.files?.file) {
      throw new AppError(PublicMessages.NO_FILE, 400);
    }

    const file = req.files.file;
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
      res.status(201).json(publicJob(updated));
    } catch (err) {
      await updateJob(job.id, {
        status: JobStatus.FAILED,
        error: err.message,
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

    res.status(201).json(publicJob(updated));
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
      res.status(201).json(publicJob(updated));
    } catch (err) {
      await updateJob(job.id, {
        status: JobStatus.FAILED,
        error: err.message,
      });
      throw err;
    }
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    res.json(publicJob(job));
  })
);

router.patch(
  "/:id/text",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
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
  "/:id/translate",
  translateLimiter,
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.JOB_NOT_READY_TRANSLATE, 409);
    }

    const { language } = req.body;
    if (!language) throw new AppError(PublicMessages.LANGUAGE_REQUIRED, 400);

    if (job.translatedText && job.targetLanguage === language) {
      return res.json(publicJob(job));
    }

    const sourceText = assertTextWithinLimit(
      job.text ?? (await readJobText(job.id)),
      "text"
    );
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

router.post(
  "/:id/speech",
  ttsLimiter,
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.JOB_NOT_READY_SPEECH, 409);
    }

    const { voice, language } = req.body;
    if (!voice || !language) {
      throw new AppError(PublicMessages.VOICE_REQUIRED, 400);
    }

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
  "/:id/speech/preview",
  ttsLimiter,
  asyncHandler(async (req, res) => {
    if (demoConfig.enabled && demoConfig.disableVoicePreviewApi) {
      throw new AppError(
        "Live voice preview is disabled in this demo. Use the bundled sample player instead.",
        403
      );
    }

    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.JOB_NOT_READY_SPEECH, 409);
    }

    const { voice, language } = req.body;
    if (!voice || !language) {
      throw new AppError(PublicMessages.VOICE_REQUIRED, 400);
    }

    const cached = await getCachedVoicePreview(voice, language);
    if (cached) {
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Content-Disposition", 'inline; filename="voice-preview.wav"');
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

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Disposition", 'inline; filename="voice-preview.wav"');
    res.send(buffer);
  })
);

router.post(
  "/:id/speech/listen",
  ttsLimiter,
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.JOB_NOT_READY_SPEECH, 409);
    }

    const { voice, language } = req.body;
    if (!voice || !language) {
      throw new AppError(PublicMessages.VOICE_REQUIRED, 400);
    }

    const text = await resolveSpeechText(job, language);
    const { buffer, reused } = await getOrCreateSpeechBuffer(
      job,
      text,
      voice,
      language
    );

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Disposition", 'inline; filename="listen.wav"');
    res.setHeader("X-Speech-Cache", reused ? "reused" : "fresh");
    res.send(buffer);
  })
);

router.get(
  "/:id/audio",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (!job.audioReady) throw new AppError(PublicMessages.AUDIO_NOT_READY, 404);

    const audioPath = getAudioPath(job.id);

    try {
      await fs.access(audioPath);
    } catch {
      throw new AppError(PublicMessages.AUDIO_NOT_FOUND, 404);
    }

    res.setHeader("Content-Type", mime.lookup(audioPath) || "audio/wav");
    res.setHeader("Content-Disposition", 'inline; filename="texdio-audio.wav"');

    const file = await fs.readFile(audioPath);
    res.send(file);
  })
);

router.get(
  "/:id/text/download",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.TEXT_NOT_AVAILABLE, 404);
    }

    const filename = job.translatedText ? "translated.txt" : "text.txt";
    const text = await readJobText(job.id, filename);

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(text);
  })
);

router.get(
  "/:id/image",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (!job.imageFileName) {
      throw new AppError("No image is available for this job.", 404);
    }

    const imagePath = path.join(getJobDir(job.id), job.imageFileName);

    try {
      await fs.access(imagePath);
    } catch {
      throw new AppError("Image file not found.", 404);
    }

    res.setHeader("Content-Type", mime.lookup(imagePath) || "image/jpeg");
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.send(await fs.readFile(imagePath));
  })
);

router.post(
  "/:id/share",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.TEXT_NOT_AVAILABLE, 404);
    }

    const shareToken = crypto.randomBytes(12).toString("hex");
    const shareExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await updateJob(job.id, { shareToken, shareExpiresAt });

    res.json({
      shareToken,
      shareUrl: `/share/${shareToken}`,
      expiresAt: shareExpiresAt,
    });
  })
);

router.post(
  "/:id/speech/word",
  ttsLimiter,
  asyncHandler(async (req, res) => {
    if (demoConfig.enabled && demoConfig.disableWordTts) {
      throw new AppError(
        "Word pronunciation is disabled in this public demo.",
        403
      );
    }

    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.JOB_NOT_READY_SPEECH, 409);
    }

    const { word, voice, language } = req.body;
    if (!word || typeof word !== "string" || !word.trim()) {
      throw new AppError("Please provide a word to pronounce.", 400);
    }
    if (!voice || !language) {
      throw new AppError(PublicMessages.VOICE_REQUIRED, 400);
    }

    const trimmedWord = word.trim().slice(0, 40);
    const buffer = await synthesizeSpeechBuffer(trimmedWord, voice, language);

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Disposition", 'inline; filename="word.wav"');
    res.send(buffer);
  })
);

router.get(
  "/:id/srt/download",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.TEXT_NOT_AVAILABLE, 404);
    }

    const text =
      job.translatedText ??
      job.text ??
      (await readJobText(job.id));

    const srt = textToSrt(text);

    res.setHeader("Content-Type", "application/x-subrip; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="texdio-captions.srt"');
    res.send(srt);
  })
);

router.get(
  "/:id/epub/download",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.TEXT_NOT_AVAILABLE, 404);
    }

    const text =
      job.translatedText ??
      job.text ??
      (await readJobText(job.id));

    const buffer = await buildEpubBuffer({
      title: "TexDio Export",
      author: "TexDio",
      text,
    });

    res.setHeader("Content-Type", "application/epub+zip");
    res.setHeader("Content-Disposition", 'attachment; filename="texdio-export.epub"');
    res.send(buffer);
  })
);

router.get(
  "/:id/download/all",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.TEXT_NOT_AVAILABLE, 404);
    }

    const textFilename = job.translatedText ? "translated.txt" : "text.txt";
    const text = await readJobText(job.id, textFilename);
    const audioPath = getAudioPath(job.id);

    res.setHeader("Content-Type", "application/zip");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="texdio-export.zip"'
    );

    const archive = archiver("zip", { zlib: { level: 9 } });
    archive.pipe(res);
    archive.append(text, { name: textFilename });

    if (job.audioReady) {
      try {
        await fs.access(audioPath);
        archive.file(audioPath, { name: "audio.wav" });
      } catch {
        // audio missing — still export text
      }
    }

    archive.append(textToSrt(text), { name: "captions.srt" });

    await archive.finalize();
  })
);

function publicJob(job) {
  return {
    id: job.id,
    status: job.status,
    sourceType: job.sourceType,
    text: job.text,
    detectedLanguage: job.detectedLanguage,
    detectedLanguageName: getLanguageDisplayName(job.detectedLanguage),
    ocrWords: job.ocrWords ?? [],
    hasImage: Boolean(job.imageFileName),
    imageUrl: job.imageFileName ? `/api/jobs/${job.id}/image` : null,
    translatedText: job.translatedText,
    targetLanguage: job.targetLanguage,
    voice: job.voice,
    audioReady: job.audioReady,
    shareToken: job.shareToken,
    shareExpiresAt: job.shareExpiresAt,
    error: job.error,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

export default router;