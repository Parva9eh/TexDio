const API_BASE = "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ?? "Something went wrong. Please try again."
    );
  }

  return data;
}

export function getHealth() {
  return request("/health");
}

export function getRegions() {
  return request("/regions");
}

export function getJob(id) {
  return request(`/jobs/${id}`);
}

export async function createJobFromFile(file) {
  const formData = new FormData();
  formData.append("file", file);
  return request("/jobs", { method: "POST", body: formData });
}

export function createJobFromText(text) {
  return request("/jobs/text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}

export function createJobFromUrl(url) {
  return request("/jobs/url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
}

export function updateJobText(id, text) {
  return request(`/jobs/${id}/text`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}

export function translateJob(id, language) {
  return request(`/jobs/${id}/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ language }),
  });
}

export function generateSpeech(id, voice, language) {
  return request(`/jobs/${id}/speech`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ voice, language }),
  });
}

export async function listenToText(id, voice, language) {
  const response = await fetch(`${API_BASE}/jobs/${id}/speech/listen`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ voice, language }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(
      data?.error ?? "Something went wrong. Please try again."
    );
  }

  const blob = await response.blob();
  const reused = response.headers.get("X-Speech-Cache") === "reused";
  return { blob, reused };
}

export async function previewVoice(id, voice, language) {
  const response = await fetch(`${API_BASE}/jobs/${id}/speech/preview`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ voice, language }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(
      data?.error ?? "Something went wrong. Please try again."
    );
  }

  return response.blob();
}

export function getAudioUrl(id) {
  return `${API_BASE}/jobs/${id}/audio`;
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

export function getJobImageUrl(id) {
  return `${API_BASE}/jobs/${id}/image`;
}

export function createShareLink(id) {
  return request(`/jobs/${id}/share`, { method: "POST" });
}

export async function pronounceWord(id, word, voice, language) {
  const response = await fetch(`${API_BASE}/jobs/${id}/speech/word`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ word, voice, language }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error ?? "Something went wrong. Please try again.");
  }

  return response.blob();
}