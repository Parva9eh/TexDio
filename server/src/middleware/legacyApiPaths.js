const LEGACY_API_ROOTS = ["/health", "/regions", "/jobs", "/share"];

/** Rewrite /regions → /api/regions for clients missing the /api prefix in VITE_API_URL. */
export function rewriteLegacyApiPaths(req, _res, next) {
  if (req.path.startsWith("/api")) {
    next();
    return;
  }

  const isLegacy = LEGACY_API_ROOTS.some(
    (root) => req.path === root || req.path.startsWith(`${root}/`)
  );

  if (isLegacy) {
    req.url = `/api${req.url}`;
  }

  next();
}