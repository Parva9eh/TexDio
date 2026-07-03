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

export function createJobFromUrl(url) {
  return request("/jobs/url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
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

export function getAudioUrl(id) {
  return `${API_BASE}/jobs/${id}/audio`;
}

export function getTextDownloadUrl(id) {
  return `${API_BASE}/jobs/${id}/text/download`;
}