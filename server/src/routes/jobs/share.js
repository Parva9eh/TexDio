import { Router } from "express";
import crypto from "crypto";
import { asyncHandler, AppError } from "../../middleware/errorHandler.js";
import { PublicMessages } from "../../utils/userErrors.js";
import { updateJob, JobStatus } from "../../store/jobStore.js";
import { requireJob } from "../../middleware/requireJob.js";

const router = Router({ mergeParams: true });

router.post(
  "/share",
  requireJob({ owner: true, headerOnly: true }),
  asyncHandler(async (req, res) => {
    const job = req.job;
    if (job.status !== JobStatus.READY) {
      throw new AppError(PublicMessages.TEXT_NOT_AVAILABLE, 404);
    }

    const shareToken = crypto.randomBytes(12).toString("hex");
    const shareExpiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    ).toISOString();

    await updateJob(job.id, { shareToken, shareExpiresAt });

    res.json({
      shareToken,
      shareUrl: `/share/${shareToken}`,
      expiresAt: shareExpiresAt,
    });
  })
);

export default router;
