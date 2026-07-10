import path from "path";
import { AppError } from "../middleware/errorHandler.js";

const ALLOWED_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".bmp",
  ".tif",
  ".tiff",
  ".heic",
  ".heif",
  ".gif",
]);

const ALLOWED_MIME_PREFIXES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/bmp",
  "image/tiff",
  "image/heic",
  "image/heif",
  "image/gif",
];

export type UploadedFileLike = {
  name?: string;
  mimetype?: string;
};

/**
 * Reject non-image uploads before they hit disk or Azure.
 */
export function assertAllowedImageUpload(file: UploadedFileLike | null | undefined): true {
  if (!file) {
    throw new AppError("Please choose an image to upload.", 400);
  }

  const name = file.name || "upload.jpg";
  const ext = path.extname(name).toLowerCase();
  const mime = String(file.mimetype || "").toLowerCase();

  const mimeOk =
    !mime ||
    mime === "application/octet-stream" ||
    ALLOWED_MIME_PREFIXES.some((p) => mime === p || mime.startsWith(p));

  if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
    throw new AppError(
      "Please choose a JPEG, PNG, WebP, HEIC, BMP, or TIFF image.",
      400
    );
  }

  if (!mimeOk) {
    throw new AppError(
      "Please choose a JPEG, PNG, WebP, HEIC, BMP, or TIFF image.",
      400
    );
  }

  if (!ext && mime && !ALLOWED_MIME_PREFIXES.some((p) => mime.startsWith(p))) {
    throw new AppError(
      "Please choose a JPEG, PNG, WebP, HEIC, BMP, or TIFF image.",
      400
    );
  }

  return true;
}

export { ALLOWED_EXTENSIONS, ALLOWED_MIME_PREFIXES };
