const EVENTS_KEY = "texdio_events";

export function trackEvent(name, detail = {}) {
  const event = {
    name,
    detail,
    at: new Date().toISOString(),
  };

  if (import.meta.env.DEV) {
    console.debug("[analytics]", event);
  }

  try {
    const existing = JSON.parse(sessionStorage.getItem(EVENTS_KEY) ?? "[]");
    existing.push(event);
    sessionStorage.setItem(EVENTS_KEY, JSON.stringify(existing.slice(-50)));
  } catch {
    // ignore storage errors
  }
}