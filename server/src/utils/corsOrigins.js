export function parseAllowedOrigins(raw = process.env.CLIENT_URL) {
  const value = raw ?? "http://localhost:5173";
  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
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
    } else {
      callback(new Error(`Origin not allowed by CORS: ${origin}`));
    }
  };
}