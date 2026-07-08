function normalizeApiBase(raw) {
  const trimmed = raw?.replace(/\/$/, "") ?? "";
  if (!trimmed) return "/api";

  // Absolute production URLs must include the /api prefix (Render serves routes under /api).
  if (/^https?:\/\//i.test(trimmed) && !trimmed.endsWith("/api")) {
    return `${trimmed}/api`;
  }

  return trimmed;
}

/** Base path for API calls. Defaults to `/api` (Vite dev proxy). Set `VITE_API_URL` in production. */
export const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL);