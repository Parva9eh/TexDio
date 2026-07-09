import { AppError } from "../middleware/errorHandler.js";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

function isPrivateIpv4(host) {
  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

function isPrivateIpv6(host) {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (h === "::1") return true;
  if (h.startsWith("fc") || h.startsWith("fd")) return true; // ULA
  if (h.startsWith("fe80")) return true; // link-local
  return false;
}

export function assertSafeImageUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new AppError("Please enter a valid image link.", 400);
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new AppError("Image links must use http or https.", 400);
  }

  const host = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTS.has(host) ||
    isPrivateIpv4(host) ||
    isPrivateIpv6(host)
  ) {
    throw new AppError("That image link is not allowed.", 400);
  }

  if (host.endsWith(".local") || host.endsWith(".internal")) {
    throw new AppError("That image link is not allowed.", 400);
  }

  return parsed.toString();
}
