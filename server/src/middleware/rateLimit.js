const buckets = new Map();

function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || "unknown";
}

export function createRateLimiter({
  windowMs,
  max,
  scope = "default",
  message = "Too many requests. Please wait a moment and try again.",
}) {
  return (req, res, next) => {
    const ip = getClientIp(req);
    const key = `${scope}:${ip}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    const remaining = Math.max(0, max - bucket.count);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader(
      "X-RateLimit-Reset",
      String(Math.ceil(bucket.resetAt / 1000))
    );

    if (bucket.count > max) {
      return res.status(429).json({ error: message });
    }

    return next();
  };
}

export function clearRateLimitBuckets() {
  buckets.clear();
}

const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets.entries()) {
    if (now >= bucket.resetAt) buckets.delete(key);
  }
}, CLEANUP_INTERVAL_MS).unref?.();