import { getOwnerToken } from "./session.js";

/** Match server DOWNLOAD_TTL_MS (1 hour). */
const DOWNLOAD_TTL_MS = 60 * 60 * 1000;

async function hmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Append short-lived HMAC query params instead of the raw owner token.
 * Server verifies with the job's owner token as the HMAC key.
 */
export async function withSignedQuery(url, jobId, resource) {
  const token = getOwnerToken(jobId);
  if (!token || !jobId || !resource) return url;

  const exp = Date.now() + DOWNLOAD_TTL_MS;
  const sig = await hmacSha256Hex(token, `${jobId}:${resource}:${exp}`);
  const sep = url.includes("?") ? "&" : "?";
  const params = new URLSearchParams({
    exp: String(exp),
    sig,
    resource,
  });
  return `${url}${sep}${params.toString()}`;
}
