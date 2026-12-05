import { PublicMessages } from "../utils/userErrors.js";

export function errorHandler(err, req, res, _next) {
  const status = err.status ?? 500;
  const type = err.type ? ` type=${err.type}` : "";
  const route = req?.method && req?.path ? ` route=${req.method} ${req.path}` : "";
  console.error(
    `${err.name ?? "Error"} status=${status}${type} message=${err.message ?? ""}${route}`
  );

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