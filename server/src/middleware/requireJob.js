import crypto from "crypto";
import { AppError } from "./errorHandler.js";
import { PublicMessages } from "../utils/userErrors.js";
import { getJob, JobStatus } from "../store/jobStore.js";
import { readOwnerCookie } from "../utils/ownerCookie.js";

function extractOwnerToken(req) {
  const header = req.get("X-Job-Owner-Token");
  if (header && typeof header === "string" && header.trim()) {
    return header.trim();
  }
  return null;
}

function tokensMatch(expected, provided) {
  if (!expected || !provided) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Load job by :id.
 * Owner auth (when owner=true): header OR HttpOnly cookie only.
 * Media GETs rely on cookies (credentials); JSON APIs send the header.
 */
export function requireJob({
  ready = false,
  owner = true,
  headerOnly = false,
  readyMessage = PublicMessages.JOB_NOT_READY,
} = {}) {
  return async (req, _res, next) => {
    try {
      const job = await getJob(req.params.id);
      if (!job) {
        throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
      }

      if (owner) {
        const headerToken = extractOwnerToken(req);
        const cookieToken = headerOnly ? null : readOwnerCookie(req, job.id);
        const ok =
          tokensMatch(job.ownerToken, headerToken) ||
          tokensMatch(job.ownerToken, cookieToken);

        if (!ok) {
          throw new AppError(
            "You don't have access to this session. Please start over from this device.",
            403
          );
        }
      }

      if (ready && job.status !== JobStatus.READY) {
        throw new AppError(readyMessage, 409);
      }

      req.job = job;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireReadyJob(options = {}) {
  return requireJob({
    ready: true,
    owner: true,
    readyMessage: PublicMessages.JOB_NOT_READY_SPEECH,
    ...options,
  });
}
