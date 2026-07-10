const COOKIE_PREFIX = "texdio_own_";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function useSecureCookies() {
  if (process.env.COOKIE_SECURE === "0") return false;
  if (process.env.COOKIE_SECURE === "1") return true;
  return process.env.NODE_ENV === "production";
}

/**
 * Cross-site (Vercel → Render) needs SameSite=None + Secure.
 * Same-site local dev (localhost ports) uses Lax.
 */
function sameSite() {
  if (process.env.COOKIE_SAMESITE) {
    return process.env.COOKIE_SAMESITE;
  }
  return useSecureCookies() ? "none" : "lax";
}

export function ownerCookieName(jobId) {
  return `${COOKIE_PREFIX}${jobId}`;
}

/**
 * Set HttpOnly owner cookie after job creation.
 * Browsers send it automatically on credentialed API requests and media GETs.
 */
export function setOwnerCookie(res, jobId, ownerToken) {
  if (!jobId || !ownerToken) return;

  res.cookie(ownerCookieName(jobId), ownerToken, {
    httpOnly: true,
    secure: useSecureCookies(),
    sameSite: sameSite(),
    maxAge: MAX_AGE_MS,
    path: "/",
  });
}

export function clearOwnerCookie(res, jobId) {
  res.clearCookie(ownerCookieName(jobId), {
    httpOnly: true,
    secure: useSecureCookies(),
    sameSite: sameSite(),
    path: "/",
  });
}

export function readOwnerCookie(req, jobId) {
  const name = ownerCookieName(jobId);
  const value = req.cookies?.[name];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
