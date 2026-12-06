import { API_BASE } from "../config/api.js";
import { getOwnerToken, setOwnerToken } from "../utils/session.js";

const SERVICE_DOWN =
  "We can't reach the service right now. Wait a minute and try again. Your text is still here.";

function minutesUntil(response) {
  const retryAfter = response.headers?.get?.("Retry-After");
  if (retryAfter) {
    const asNumber = Number(retryAfter);
    if (Number.isFinite(asNumber)) return Math.max(1, Math.ceil(asNumber / 60));
    const at = Date.parse(retryAfter);
    if (!Number.isNaN(at)) return Math.max(1, Math.ceil((at - Date.now()) / 60000));
  }
  const reset = Number(response.headers?.get?.("X-RateLimit-Reset"));
  if (!Number.isFinite(reset) || reset <= 0) return null;
  const atMs = reset > 1e12 ? reset : reset * 1000;
  const minutes = Math.ceil((atMs - Date.now()) / 60000);
  return minutes > 0 ? minutes : null;
}

function limitMessage(response) {
  const minutes = minutesUntil(response);
  if (minutes == null) {
    return "You've used all your tries for this hour. No return time was given.";
  }
  const unit = minutes === 1 ? "minute" : "minutes";
  return `You've used all your tries for this hour. You can try again in about ${minutes} ${unit}.`;
}

function buildApiError(response, data) {
  if (response.status === 429) return limitMessage(response);
  if (data?.error) return data.error;

  if (response.status === 403) {
    return "You don't have access to this session. Please start over.";
  }
  if (response.status === 404) {
    console.error(`Request failed status=404`);
    return "That isn't available right now. Please start over.";
  }
  if (response.status >= 500) {
    console.error(`Request failed status=${response.status}`);
    return SERVICE_DOWN;
  }
  return "Something went wrong. Please try again.";
}

/** Header fallback when cookie is missing (API tools, restored sessions). */
function ownerHeaders(jobId, extra = {}) {
  const token = getOwnerToken(jobId);
  if (!token) return { ...extra };
  return { ...extra, "X-Job-Owner-Token": token };
}

function rememberOwner(job) {
  if (job?.id && job?.ownerToken) {
    setOwnerToken(job.id, job.ownerToken);
  }
  return job;
}

function appendCacheBust(url, key, value) {
  if (value == null || value === "") return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}${key}=${encodeURIComponent(String(value))}`;
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...options,
    });
  } catch (err) {
    console.error("Request failed", err);
    throw new Error(SERVICE_DOWN);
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
    response = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...options,
    });
  } catch (err) {
    console.error("Request failed", err);
    throw new Error(SERVICE_DOWN);
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(buildApiError(response, data));
  }

  return response;
}

export async function getHealth() {
  try {
    const response = await fetch(`${API_BASE}/health`, {
      credentials: "include",
    });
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

function clarifyNetworkError(err) {
  console.error("Clarify request failed", err);
  return new Error(SERVICE_DOWN);
}

export async function clarifyLetter({ file, text, language, onStage, signal }) {
  const headers = { Accept: "application/x-ndjson" };
  let response;
  try {
    if (file) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("language", language);
      response = await fetch(`${API_BASE}/clarify`, {
        method: "POST",
        headers,
        body: formData,
        signal,
      });
    } else {
      response = await fetch(`${API_BASE}/clarify`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ text, language }),
        signal,
      });
    }
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw clarifyNetworkError(err);
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(buildApiError(response, data));
  }

  const type = response.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    return response.json();
  }
  if (!response.body) {
    throw new Error("Something went wrong. Please try again.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let event;
      try {
        event = JSON.parse(trimmed);
      } catch {
        throw new Error("Something went wrong. Please try again.");
      }
      if (event.error) throw new Error(event.error);
      if (event.stage) onStage?.(event.stage);
      if (event.result) result = event.result;
    }
  }

  if (!result) {
    throw new Error("Something went wrong. Please try again.");
  }
  return result;
}

export async function clarifySpeak({ text, language }) {
  let response;
  try {
    response = await fetch(`${API_BASE}/clarify/speak`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language }),
    });
  } catch (err) {
    throw clarifyNetworkError(err);
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (response.status === 404) {
      throw new Error(
        "Listen isn't available on the server yet. Please try again later."
      );
    }
    throw new Error(buildApiError(response, data));
  }

  return response.blob();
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

/**
 * Media/download URLs rely on HttpOnly owner cookies (credentials on same API host).
 * Optional cache-bust query is not auth.
 */
export function getAudioUrl(id, cacheKey) {
  return appendCacheBust(`${API_BASE}/jobs/${id}/audio`, "t", cacheKey);
}

export function getTextDownloadUrl(id) {
  return `${API_BASE}/jobs/${id}/text/download`;
}

export function getBundleDownloadUrl(id) {
  return `${API_BASE}/jobs/${id}/download/all`;
}

export function getSrtDownloadUrl(id) {
  return `${API_BASE}/jobs/${id}/srt/download`;
}

export function getEpubDownloadUrl(id) {
  return `${API_BASE}/jobs/${id}/epub/download`;
}

export function getJobImageUrl(id, cacheKey) {
  return appendCacheBust(`${API_BASE}/jobs/${id}/image`, "t", cacheKey);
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
