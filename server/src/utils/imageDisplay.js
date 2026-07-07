import path from "path";
import sharp from "sharp";

const DISPLAY_FILENAME = "display.jpg";

const CONVERT_EXTENSIONS = new Set([".heic", ".heif"]);

export function needsDisplayConversion(filename) {
  return CONVERT_EXTENSIONS.has(path.extname(filename).toLowerCase());
}

export async function ensureDisplayableImage(jobDir, uploadedPath, originalName) {
  if (!needsDisplayConversion(originalName)) {
    return path.basename(uploadedPath);
  }

  const outputPath = path.join(jobDir, DISPLAY_FILENAME);
  try {
    await sharp(uploadedPath).rotate().jpeg({ quality: 88 }).toFile(outputPath);
    return DISPLAY_FILENAME;
  } catch {
    return path.basename(uploadedPath);
  }
}