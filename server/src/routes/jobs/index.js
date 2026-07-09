import { Router } from "express";
import { asyncHandler } from "../../middleware/errorHandler.js";
import { publicJob } from "../../utils/publicJob.js";
import { requireJob } from "../../middleware/requireJob.js";
import createRouter from "./create.js";
import textRouter from "./text.js";
import speechRouter from "./speech.js";
import exportsRouter from "./exports.js";
import shareRouter from "./share.js";

const router = Router();

// Create jobs (no :id)
router.use(createRouter);

// Fetch job (owner required)
router.get(
  "/:id",
  requireJob({ owner: true }),
  asyncHandler(async (req, res) => {
    res.json(publicJob(req.job));
  })
);

// Domain routes under /:id/*
router.use("/:id", textRouter);
router.use("/:id", speechRouter);
router.use("/:id", exportsRouter);
router.use("/:id", shareRouter);

export default router;
