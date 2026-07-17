function normalizeApiBase(raw) {
  const trimmed = raw?.replace(/\/$/, "") ?? "";
  if (!trimmed) return "/api";

  // Absolute production URLs must include the /api prefix (Render serves routes under /api).
  if (/^https?:\/\//i.test(trimmed) && !trimmed.endsWith("/api")) {
    return `${trimmed}/api`;
  }

  return trimmed;
}

/**
 * Base path for API calls.
 * - Local dev: defaults to `/api` (Vite proxy → Express).
 * - Production: set `VITE_API_URL` to `https://YOUR-API.onrender.com/api` at build time.
 *   If missing, POSTs hit the static host and fail with HTTP 405.
 */
export const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL);

if (import.meta.env.PROD && !/^https?:\/\//i.test(API_BASE)) {
  console.error(
    "[TexDio] VITE_API_URL is not an absolute API URL. " +
      "Set it on Vercel to https://YOUR-API.onrender.com/api and redeploy. " +
      `Current API_BASE=${API_BASE}`
  );
}