import { API_BASE } from "../config/api.js";
import { getOwnerToken, setOwnerToken } from "../utils/session.js";

function buildApiError(response, data) {
  if (data?.error) return data.error;

  if (import.meta.env.PROD) {
    if (response.status === 404) {
      return "The TexDio API was not found. Set VITE_API_URL to your Render URL including /api (e.g. https://YOUR-API.onrender.com/api), then redeploy Vercel.";
    }
    if (response.status === 403) {
      return data?.error ?? "You don't have access to this session. Please start over.";
    }
    if (response.status >= 500) {
      return "The TexDio API is unavailable. Verify the backend is running and Azure keys are set.";
    }
    return "Something went wrong. Please try again.";
  }

  if (response.status === 404) {
    return "The TexDio API was not found. Start the backend with npm run dev from the project root.";
  }

  if (response.status >= 500) {
    return "The TexDio server is unavailable or misconfigured. Run npm run dev from the project root and check server/.env.";
  }

  return "Something went wrong. Please try again.";
}

function ownerHeaders(jobId, extra = {}) {
  const token = getOwnerToken(jobId);
  if (!token) return { ...extra };
  return { ...extra, "X-Job-Owner-Token": token };
}

function withOwnerQuery(url, jobId) {
  const token = getOwnerToken(jobId);
  if (!token) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}ownerToken=${encodeURIComponent(token)}`;
}

function rememberOwner(job) {
  if (job?.id && job?.ownerToken) {
    setOwnerToken(job.id, job.ownerToken);
  }
  return job;
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error(
      import.meta.env.PROD
        ? "Can't reach the TexDio API. Check VITE_API_URL and that the backend is deployed."
        : "Can't reach the TexDio server. Run npm run dev from the project root."
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(buildApiError(response, data));
  }

  return data;
}

async function requestBlob(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error(
      import.meta.env.PROD
        ? "Can't reach the TexDio API. Check VITE_API_URL and that the backend is deployed."
        : "Can't reach the TexDio server. Run npm run dev from the project root."
    );
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(buildApiError(response, data));
  }

  return response;
}

export async function getHealth() {
  try {
    const response = await fetch(`${API_BASE}/health`);
    if (response.status === 404) return { demoMode: false };
    const data = await response.json().catch(() => null);
    if (!response.ok) return { demoMode: false };
    return data;
  } catch {
    return { demoMode: false };
  }
}

export function getRegions() {
  return request("/regions");
}

export function getJob(id) {
  return request(`/jobs/${id}`, {
    headers: ownerHeaders(id),
  });
}

export async function createJobFromFile(file) {
  const formData = new FormData();
  formData.append("file", file);
  const job = await request("/jobs", { method: "POST", body: formData });
  return rememberOwner(job);
}

export async function createJobFromText(text) {
  const job = await request("/jobs/text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  return rememberOwner(job);
}

export async function createJobFromUrl(url) {
  const job = await request("/jobs/url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  return rememberOwner(job);
}

export function updateJobText(id, text) {
  return request(`/jobs/${id}/text`, {
    method: "PATCH",
    headers: ownerHeaders(id, { "Content-Type": "application/json" }),
    body: JSON.stringify({ text }),
  });
}

export function translateJob(id, language) {
  return request(`/jobs/${id}/translate`, {
    method: "POST",
    headers: ownerHeaders(id, { "Content-Type": "application/json" }),
    body: JSON.stringify({ language }),
  });
}

export function generateSpeech(id, voice, language) {
  return request(`/jobs/${id}/speech`, {
    method: "POST",
    headers: ownerHeaders(id, { "Content-Type": "application/json" }),
    body: JSON.stringify({ voice, language }),
  });
}

export async function listenToText(id, voice, language) {
  const response = await requestBlob(`/jobs/${id}/speech/listen`, {
    method: "POST",
    headers: ownerHeaders(id, { "Content-Type": "application/json" }),
    body: JSON.stringify({ voice, language }),
  });

  const blob = await response.blob();
  const reused = response.headers.get("X-Speech-Cache") === "reused";
  return { blob, reused };
}

export async function previewVoice(id, voice, language) {
  const response = await requestBlob(`/jobs/${id}/speech/preview`, {
    method: "POST",
    headers: ownerHeaders(id, { "Content-Type": "application/json" }),
    body: JSON.stringify({ voice, language }),
  });
  return response.blob();
}

export function getAudioUrl(id) {
  return withOwnerQuery(`${API_BASE}/jobs/${id}/audio`, id);
}

export function getTextDownloadUrl(id) {
  return withOwnerQuery(`${API_BASE}/jobs/${id}/text/download`, id);
}

export function getBundleDownloadUrl(id) {
  return withOwnerQuery(`${API_BASE}/jobs/${id}/download/all`, id);
}

export function getSrtDownloadUrl(id) {
  return withOwnerQuery(`${API_BASE}/jobs/${id}/srt/download`, id);
}

export function getEpubDownloadUrl(id) {
  return withOwnerQuery(`${API_BASE}/jobs/${id}/epub/download`, id);
}

export function getJobImageUrl(id) {
  return withOwnerQuery(`${API_BASE}/jobs/${id}/image`, id);
}

export function createShareLink(id) {
  return request(`/jobs/${id}/share`, {
    method: "POST",
    headers: ownerHeaders(id),
  });
}

export async function pronounceWord(id, word, voice, language) {
  const response = await requestBlob(`/jobs/${id}/speech/word`, {
    method: "POST",
    headers: ownerHeaders(id, { "Content-Type": "application/json" }),
    body: JSON.stringify({ word, voice, language }),
  });
  return response.blob();
}
