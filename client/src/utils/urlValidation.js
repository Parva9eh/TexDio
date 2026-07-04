const IMAGE_EXTENSIONS = /\.(jpe?g|png|gif|webp|bmp|tiff?|svg)(\?.*)?$/i;

export function looksLikeImageUrl(url) {
  try {
    const parsed = new URL(url);
    if (IMAGE_EXTENSIONS.test(parsed.pathname)) return true;
    if (parsed.pathname.includes("/image")) return true;
    return false;
  } catch {
    return false;
  }
}