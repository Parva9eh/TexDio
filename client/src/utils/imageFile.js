const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "heic",
  "heif",
]);

const CLARIFY_PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

export const CLARIFY_PHOTO_ACCEPT = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".heic",
  ".heif",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
].join(",");

export function isClarifyPhoto(file) {
  if (!file) return false;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (IMAGE_EXTENSIONS.has(ext)) return true;
  return CLARIFY_PHOTO_TYPES.has(file.type?.toLowerCase() ?? "");
}

export function isImageFile(file) {
  if (!file) return false;

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (IMAGE_EXTENSIONS.has(ext)) return true;

  return Boolean(file.type?.startsWith("image/"));
}

export function isBrowserDisplayable(file) {
  if (!file) return false;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "heic" || ext === "heif") return false;
  if (file.type === "image/heic" || file.type === "image/heif") return false;
  return isImageFile(file);
}