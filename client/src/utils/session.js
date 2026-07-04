const SESSION_KEY = "texdio_session";

export function saveSession({ jobId, step }) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ jobId, step }));
}

export function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}