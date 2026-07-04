import { Router } from "express";
import fs from "fs/promises";
import path from "path";
import mime from "mime-types";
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
  JobStatus,
} from "../store/jobStore.js";
import { extractTextFromImage, extractTextFromUrl } from "../services/ocrService.js";
import {
  translateText,
  detectLanguage,
} from "../services/translateService.js";
import { synthesizeSpeech, synthesizeSpeechBuffer } from "../services/ttsService.js";
import { VOICE_PREVIEW_TEXT } from "../config/previewText.js";

const router = Router();

async function resolveDetectedLanguage(text, ocrLanguage) {
  if (ocrLanguage) return ocrLanguage;
  return detectLanguage(text);
}

async function completeOcrJob(jobId, ocrResult) {
  const { text, detectedLanguage: ocrLanguage } = ocrResult;
  const detectedLanguage = await resolveDetectedLanguage(text, ocrLanguage);

  await writeJobText(jobId, text);
  return updateJob(jobId, {
    status: JobStatus.READY,
    text,
    detectedLanguage,
    translatedText: null,
    audioReady: false,
  });
}

router.post(
  "/",
  asyncHandler(async (req, res) => {
    if (!req.files?.file) {
      throw new AppError(PublicMessages.NO_FILE, 400);
    }

    const file = req.files.file;
    const job = await createJob({
      sourceType: "upload",
      sourceValue: file.name,
    });

    const jobDir = getJobDir(job.id);
    const imagePath = path.join(jobDir, file.name);
    await file.mv(imagePath);

    await updateJob(job.id, { status: JobStatus.PROCESSING });

    try {
      const ocrResult = await extractTextFromImage(imagePath);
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

router.post(
  "/text",
  asyncHandler(async (req, res) => {
    const { text } = req.body;

    if (!text || typeof text !== "string" || !text.trim()) {
      throw new AppError("Please enter some text to continue.", 400);
    }

    const trimmed = text.trim();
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
  asyncHandler(async (req, res) => {
    const { url } = req.body;

    if (!url || typeof url !== "string") {
      throw new AppError(PublicMessages.INVALID_URL, 400);
    }

    const job = await createJob({ sourceType: "url", sourceValue: url });
    await updateJob(job.id, { status: JobStatus.PROCESSING });

    try {
      const ocrResult = await extractTextFromUrl(url);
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
    if (typeof text !== "string" || !text.trim()) {
      throw new AppError("Please enter some text before saving.", 400);
    }

    await writeJobText(job.id, text.trim());
    const updated = await updateJob(job.id, {
      text: text.trim(),
      translatedText: null,
      targetLanguage: null,
      audioReady: false,
    });

    res.json(publicJob(updated));
  })
);

router.post(
  "/:id/translate",
  asyncHandler(async (req, res) => {
    const job = getJob(req.params.id);
    if (!job) throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.JOB_NOT_READY_TRANSLATE, 409);
    }

    const { language } = req.body;
    if (!language) throw new AppError(PublicMessages.LANGUAGE_REQUIRED, 400);

    const sourceText = job.text ?? (await readJobText(job.id));
    const translated = await translateText(sourceText, language);
    await writeJobText(job.id, translated, "translated.txt");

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

    const text =
      job.translatedText ??
      job.text ??
      (await readJobText(job.id));

    const audioPath = getAudioPath(job.id);
    await synthesizeSpeech(text, voice, language, audioPath);

    const updated = await updateJob(job.id, {
      voice,
      targetLanguage: language,
      audioReady: true,
    });

    res.json(publicJob(updated));
  })
);

router.post(
  "/:id/speech/preview",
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

    let previewText = VOICE_PREVIEW_TEXT;
    const isEnglish = language.toLowerCase().startsWith("en");

    if (!isEnglish) {
      previewText = await translateText(VOICE_PREVIEW_TEXT, language);
    }

    const buffer = await synthesizeSpeechBuffer(previewText, voice, language);

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Disposition", 'inline; filename="voice-preview.wav"');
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
    translatedText: job.translatedText,
    targetLanguage: job.targetLanguage,
    voice: job.voice,
    audioReady: job.audioReady,
    error: job.error,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

export default router;