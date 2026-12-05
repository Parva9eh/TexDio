import sharp from "sharp";
import { AppError } from "../middleware/errorHandler.js";

const MAX_EDGE = 2000;
const MAX_BYTES = 3_500_000;

/** Resize in memory so a phone photo can go to OCR without being saved. */
export async function prepareClarifyImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError("Please choose an image to upload.", 400);
  }

  try {
    const image = sharp(buffer, { failOn: "none", limitInputPixels: 40e6 }).rotate();
    const meta = await image.metadata();
    const edge = Math.max(meta.width ?? 0, meta.height ?? 0);
    const alreadySmallJpeg =
      buffer.length <= MAX_BYTES &&
      edge > 0 &&
      edge <= MAX_EDGE &&
      meta.format === "jpeg";
    if (alreadySmallJpeg) return buffer;

    return await image
      .resize({
        width: MAX_EDGE,
        height: MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch {
    throw new AppError(
      "We couldn't read that image. Please try a clear JPEG, PNG, or HEIC photo.",
      400
    );
  }
}
