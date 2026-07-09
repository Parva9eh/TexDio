import fs from "fs";
import path from "path";
import mime from "mime-types";
import { AppError } from "../middleware/errorHandler.js";

/**
 * Stream a local file to the response without buffering the full body in memory.
 */
export function sendLocalFile(res, filePath, {
  contentType,
  disposition,
  cacheControl,
  notFoundMessage = "File not found.",
} = {}) {
  if (!fs.existsSync(filePath)) {
    throw new AppError(notFoundMessage, 404);
  }

  const type = contentType || mime.lookup(filePath) || "application/octet-stream";
  res.setHeader("Content-Type", type);
  if (disposition) {
    res.setHeader("Content-Disposition", disposition);
  }
  if (cacheControl) {
    res.setHeader("Cache-Control", cacheControl);
  }

  const stream = fs.createReadStream(filePath);
  stream.on("error", () => {
    if (!res.headersSent) {
      res.status(500).json({ error: "Could not read file." });
    } else {
      res.destroy();
    }
  });
  stream.pipe(res);
}

export function absolutePath(...parts) {
  return path.resolve(...parts);
}
