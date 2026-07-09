const SESSION_KEY = "texdio_session";

export function saveSession({ jobId, ownerToken, step }) {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      jobId: jobId ?? null,
      ownerToken: ownerToken ?? null,
      step,
    })
  );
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

/** In-memory owner tokens for the current page lifetime (also persisted in session). */
const ownerTokens = new Map();

export function setOwnerToken(jobId, ownerToken) {
  if (!jobId || !ownerToken) return;
  ownerTokens.set(jobId, ownerToken);
}

export function getOwnerToken(jobId) {
  if (!jobId) return null;
  return ownerTokens.get(jobId) ?? null;
}

export function clearOwnerTokens() {
  ownerTokens.clear();
}

export function hydrateOwnerTokenFromSession() {
  const session = loadSession();
  if (session?.jobId && session?.ownerToken) {
    setOwnerToken(session.jobId, session.ownerToken);
  }
}
