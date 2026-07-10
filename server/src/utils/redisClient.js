/**
 * Optional Redis client for multi-instance rate limits (and future shared state).
 * When REDIS_URL is unset, all helpers no-op / return null and callers use memory.
 */

/** @type {import('redis').RedisClientType | null} */
let client = null;
let connectPromise = null;
let warned = false;

export function isRedisConfigured() {
  return Boolean(process.env.REDIS_URL?.trim());
}

export async function getRedis() {
  if (!isRedisConfigured()) return null;

  if (client?.isOpen) return client;

  if (!connectPromise) {
    connectPromise = (async () => {
      try {
        const { createClient } = await import("redis");
        client = createClient({ url: process.env.REDIS_URL });
        client.on("error", (err) => {
          if (!warned) {
            console.error("Redis error:", err.message);
            warned = true;
          }
        });
        await client.connect();
        console.log("Redis connected for shared rate limits / job index.");
        return client;
      } catch (err) {
        console.error(
          "Redis unavailable — falling back to in-process stores:",
          err.message
        );
        client = null;
        return null;
      } finally {
        connectPromise = null;
      }
    })();
  }

  return connectPromise;
}

export async function closeRedis() {
  if (client?.isOpen) {
    await client.quit().catch(() => {});
  }
  client = null;
}
