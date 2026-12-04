import { PublicMessages } from "../utils/userErrors.js";

export function errorHandler(err, _req, res, _next) {
  console.error(err);

  const status = err.status ?? 500;
  const isAppError = err.name === "AppError";
  const message = isAppError
    ? err.message
    : status >= 500
      ? PublicMessages.GENERIC_RETRY
      : (err.message ?? PublicMessages.GENERIC);

  if (res.headersSent) {
    const type = String(res.getHeader("Content-Type") || "");
    if (!res.writableEnded && type.includes("application/x-ndjson")) {
      res.write(`${JSON.stringify({ error: message })}\n`);
      res.end();
    }
    return;
  }

  res.status(status).json({
    error: message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
    this.name = "AppError";
  }
}