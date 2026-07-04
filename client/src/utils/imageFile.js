const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "heic",
  "heif",
]);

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