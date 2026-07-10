import { Router } from "express";
import path from "path";
import fs from "fs/promises";
import { asyncHandler, AppError } from "../../middleware/errorHandler.js";
import { PublicMessages } from "../../utils/userErrors.js";
import {
  readJobText,
  getJobDir,
  getAudioPath,
  JobStatus,
} from "../../store/jobStore.js";
import { textToSrt } from "../../utils/srt.js";
import { buildEpubBuffer } from "../../utils/epub.js";
import { createArchiver } from "../../utils/archiver.js";
import { sendLocalFile } from "../../utils/sendFile.js";
import { requireJob } from "../../middleware/requireJob.js";
import { getAudioFormat } from "../../config/audio.js";

const router = Router({ mergeParams: true });

router.get(
  "/audio",
  requireJob({ owner: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
    if (!job.audioReady) throw new AppError(PublicMessages.AUDIO_NOT_READY, 404);

    const format = getAudioFormat();
    sendLocalFile(res, getAudioPath(job.id), {
      contentType: format.mime,
      disposition: `inline; filename="${format.filename}"`,
      notFoundMessage: PublicMessages.AUDIO_NOT_FOUND,
    });
  })
);

router.get(
  "/text/download",
  requireJob({ owner: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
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
  "/image",
  requireJob({ owner: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
    if (!job.imageFileName) {
      throw new AppError("No image is available for this job.", 404);
    }

    const imagePath = path.join(getJobDir(job.id), job.imageFileName);
    sendLocalFile(res, imagePath, {
      cacheControl: "private, max-age=3600",
      notFoundMessage: "Image file not found.",
    });
  })
);

router.get(
  "/srt/download",
  requireJob({ owner: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.TEXT_NOT_AVAILABLE, 404);
    }

    const text =
      job.translatedText ?? job.text ?? (await readJobText(job.id));

    const srt = textToSrt(text);

    res.setHeader("Content-Type", "application/x-subrip; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="texdio-captions.srt"'
    );
    res.send(srt);
  })
);

router.get(
  "/epub/download",
  requireJob({ owner: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.TEXT_NOT_AVAILABLE, 404);
    }

    const text =
      job.translatedText ?? job.text ?? (await readJobText(job.id));

    const buffer = await buildEpubBuffer({
      title: "TexDio Export",
      author: "TexDio",
      text,
    });

    res.setHeader("Content-Type", "application/epub+zip");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="texdio-export.epub"'
    );
    res.send(buffer);
  })
);

router.get(
  "/download/all",
  requireJob({ owner: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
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

    // Level 1: wav is already large/binary; avoid max-compression CPU burn
    const archive = createArchiver("zip", { zlib: { level: 1 } });
    archive.pipe(res);
    archive.append(text, { name: textFilename });

    if (job.audioReady) {
      try {
        await fs.access(audioPath);
        const format = getAudioFormat();
        archive.file(audioPath, { name: `audio.${format.ext}` });
      } catch {
        // audio missing — still export text
      }
    }

    archive.append(textToSrt(text), { name: "captions.srt" });

    try {
      const epubBuffer = await buildEpubBuffer({
        title: "TexDio Export",
        author: "TexDio",
        text,
      });
      archive.append(epubBuffer, { name: "texdio-export.epub" });
    } catch {
      // epub optional — still finish zip
    }

    await archive.finalize();
  })
);

export default router;
