import crypto from "crypto";
import { AppError } from "./errorHandler.js";
import { PublicMessages } from "../utils/userErrors.js";
import { getJob, getJobAsync, JobStatus } from "../store/jobStore.js";
import { verifyDownloadAccess } from "../utils/signedUrl.js";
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

function resourceFromRequest(req) {
  const path = req.path || "";
  if (path.endsWith("/audio") || path === "/audio") return "audio";
  if (path.includes("/image")) return "image";
  if (path.includes("/text/download")) return "text";
  if (path.includes("/srt/download")) return "srt";
  if (path.includes("/epub/download")) return "epub";
  if (path.includes("/download/all")) return "bundle";
  return null;
}

function hasValidSignedQuery(req, job) {
  const resource = resourceFromRequest(req);
  if (!resource) return false;
  const { sig, exp } = req.query || {};
  const qResource = req.query?.resource;
  if (qResource && qResource !== resource) return false;
  return verifyDownloadAccess(job.ownerToken, job.id, resource, exp, sig);
}

/**
 * Load job by :id; require owner via:
 * 1) X-Job-Owner-Token header
 * 2) HttpOnly owner cookie
 * 3) short-lived signed query (GET media only)
 */
export function requireJob({
  ready = false,
  owner = true,
  readyMessage = PublicMessages.JOB_NOT_READY,
} = {}) {
  return async (req, _res, next) => {
    try {
      const job =
        getJob(req.params.id) ?? (await getJobAsync(req.params.id));
      if (!job) {
        throw new AppError(PublicMessages.JOB_NOT_FOUND, 404);
      }

      if (owner) {
        const headerToken = extractOwnerToken(req);
        const cookieToken = readOwnerCookie(req, job.id);
        const headerOk = tokensMatch(job.ownerToken, headerToken);
        const cookieOk = tokensMatch(job.ownerToken, cookieToken);
        const signedOk = req.method === "GET" && hasValidSignedQuery(req, job);

        if (!headerOk && !cookieOk && !signedOk) {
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
