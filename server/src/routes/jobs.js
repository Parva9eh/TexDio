import { Router } from "express";
import fs from "fs/promises";
import path from "path";
import mime from "mime-types";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { PublicMessages } from "../utils/userErrors.js";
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
import { translateText } from "../services/translateService.js";
import { synthesizeSpeech } from "../services/ttsService.js";

const router = Router();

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
      const text = await extractTextFromImage(imagePath);
      await writeJobText(job.id, text);
      const updated = await updateJob(job.id, {
        status: JobStatus.READY,
        text,
      });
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
  "/url",
  asyncHandler(async (req, res) => {
    const { url } = req.body;

    if (!url || typeof url !== "string") {
      throw new AppError(PublicMessages.INVALID_URL, 400);
    }

    const job = await createJob({ sourceType: "url", sourceValue: url });
    await updateJob(job.id, { status: JobStatus.PROCESSING });

    try {
      const text = await extractTextFromUrl(url);
      await writeJobText(job.id, text);
      const updated = await updateJob(job.id, {
        status: JobStatus.READY,
        text,
      });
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

function publicJob(job) {
  return {
    id: job.id,
    status: job.status,
    sourceType: job.sourceType,
    text: job.text,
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