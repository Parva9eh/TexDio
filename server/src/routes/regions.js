import { Router } from "express";
import { regions } from "../config/voices.js";

const router = Router();

router.get("/", (_req, res) => {
  res.json(regions);
});

export default router;