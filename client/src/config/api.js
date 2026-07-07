const configured = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

/** Base path for API calls. Defaults to `/api` (Vite dev proxy). Set `VITE_API_URL` in production. */
export const API_BASE = configured || "/api";