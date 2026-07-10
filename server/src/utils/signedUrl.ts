import crypto from "crypto";

/** Download link lifetime — long enough for a session, short enough to limit leaks. */
export const DOWNLOAD_TTL_MS = 60 * 60 * 1000; // 1 hour

/**
 * HMAC signature for media/download URLs.
 * Uses the job owner token as the key so only the owning client can mint links.
 * Payload: jobId:resource:expMs
 */
export function signDownloadAccess(
  ownerToken: string,
  jobId: string,
  resource: string,
  expMs: number
): string {
  return crypto
    .createHmac("sha256", ownerToken)
    .update(`${jobId}:${resource}:${expMs}`)
    .digest("hex");
}

export function verifyDownloadAccess(
  ownerToken: string | null | undefined,
  jobId: string | null | undefined,
  resource: string | null | undefined,
  expMs: string | number | null | undefined,
  sig: string | null | undefined
): boolean {
  if (!ownerToken || !jobId || !resource || !sig || expMs == null) return false;
  const exp = Number(expMs);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const expected = signDownloadAccess(ownerToken, jobId, resource, exp);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(sig));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function buildSignedQuery(
  ownerToken: string,
  jobId: string,
  resource: string
): { exp: string; sig: string; resource: string } {
  const exp = Date.now() + DOWNLOAD_TTL_MS;
  const sig = signDownloadAccess(ownerToken, jobId, resource, exp);
  return { exp: String(exp), sig, resource };
}
