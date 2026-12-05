import { getRedis, isRedisConfigured } from "../utils/redisClient.js";

const memoryBuckets = new Map();

function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || "unknown";
}

/**
 * In-memory fixed-window counter (single process).
 */
function memoryHit(key, windowMs) {
  const now = Date.now();
  let bucket = memoryBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    memoryBuckets.set(key, bucket);
  }
  bucket.count += 1;
  return {
    count: bucket.count,
    resetAt: bucket.resetAt,
  };
}

/**
 * Redis fixed-window counter (shared across instances).
 * Key: texdio:rl:{scope}:{ip} → count; TTL = window.
 */
async function redisHit(key, windowMs) {
  const redis = await getRedis();
  if (!redis) return memoryHit(key, windowMs);

  const redisKey = `texdio:rl:${key}`;
  const count = await redis.incr(redisKey);
  if (count === 1) {
    await redis.pExpire(redisKey, windowMs);
  }
  let pttl = await redis.pTTL(redisKey);
  if (pttl < 0) pttl = windowMs;
  return {
    count,
    resetAt: Date.now() + pttl,
  };
}

/** Test-only stand-in for the Redis or memory store. Production leaves this unset. */
let consumeForTests = null;

export function setRateLimitConsumeForTests(fn) {
  consumeForTests = fn;
}

/** Shared by the paid daily budget. Throws if the Redis store errors. */
export async function consumeWindow(key, windowMs) {
  if (consumeForTests) return consumeForTests(key, windowMs);
  if (isRedisConfigured()) return redisHit(key, windowMs);
  return memoryHit(key, windowMs);
}

export function createRateLimiter({
  windowMs,
  max,
  scope = "default",
  message = "Too many requests. Please wait a moment and try again.",
  failClosed = false,
}) {
  return async (req, res, next) => {
    try {
      const ip = getClientIp(req);
      const key = `${scope}:${ip}`;
      const { count, resetAt } = await consumeWindow(key, windowMs);

      const remaining = Math.max(0, max - count);
      res.setHeader("X-RateLimit-Limit", String(max));
      res.setHeader("X-RateLimit-Remaining", String(remaining));
      res.setHeader(
        "X-RateLimit-Reset",
        String(Math.ceil(resetAt / 1000))
      );
      if (isRedisConfigured()) {
        res.setHeader("X-RateLimit-Store", "redis");
      }

      if (count > max) {
        return res.status(429).json({ error: message });
      }

      return next();
    } catch (err) {
      console.error("Rate limit error:", err.message);
      if (failClosed) {
        return res.status(503).json({
          error: "Clarify is temporarily unavailable. Please try again later.",
        });
      }
      return next();
    }
  };
}

export function clearRateLimitBuckets() {
  memoryBuckets.clear();
}

const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of memoryBuckets.entries()) {
    if (now >= bucket.resetAt) memoryBuckets.delete(key);
  }
}, CLEANUP_INTERVAL_MS).unref?.();
