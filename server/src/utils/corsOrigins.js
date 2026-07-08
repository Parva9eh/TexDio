const LOCAL_DEV_ORIGIN = "http://localhost:5173";
const VERCEL_PREVIEW_PATTERN = "https://*.vercel.app";

export function parseAllowedOrigins(raw = process.env.CLIENT_URL) {
  const value = raw ?? LOCAL_DEV_ORIGIN;
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const demoMode =
    process.env.DEMO_MODE === "1" ||
    process.env.DEMO_MODE?.toLowerCase() === "true";

  if (demoMode && !origins.includes(VERCEL_PREVIEW_PATTERN)) {
    origins.push(VERCEL_PREVIEW_PATTERN);
  }

  return origins;
}

export function isOriginAllowed(origin, allowedOrigins) {
  if (!origin) return true;

  return allowedOrigins.some((allowed) => {
    if (allowed.includes("*")) {
      const pattern =
        "^" +
        allowed.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") +
        "$";
      return new RegExp(pattern).test(origin);
    }
    return origin === allowed;
  });
}

export function createCorsOriginChecker(allowedOrigins) {
  return (origin, callback) => {
    if (isOriginAllowed(origin, allowedOrigins)) {
      callback(null, true);
      return;
    }

    console.warn(`CORS blocked origin: ${origin ?? "(none)"}`);
    callback(null, false);
  };
}