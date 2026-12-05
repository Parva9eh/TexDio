const LOCAL_DEV_ORIGIN = "http://localhost:5173";
const DEMO_ORIGINS = [
  "https://texligent.vercel.app",
  "https://texdio.vercel.app",
];

export function parseAllowedOrigins(raw = process.env.CLIENT_URL) {
  const value = raw ?? LOCAL_DEV_ORIGIN;
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin && !origin.includes("*"));

  const demoMode =
    process.env.DEMO_MODE === "1" ||
    process.env.DEMO_MODE?.toLowerCase() === "true";

  if (demoMode) {
    for (const origin of DEMO_ORIGINS) {
      if (!origins.includes(origin)) origins.push(origin);
    }
  }

  return origins;
}

export function isOriginAllowed(origin, allowedOrigins) {
  if (!origin || origin === "null") return !origin;

  return allowedOrigins.some((allowed) => origin === allowed);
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
