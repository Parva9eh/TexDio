let originalFetch;
let handlers = {};

function requestUrl(input) {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  if (input && typeof input.url === "string") return input.url;
  return "";
}

function hostOf(input) {
  const raw = requestUrl(input);
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(
      `fetch stub: cannot read a host from ${raw || "that request"}. Refusing a real network call.`
    );
  }
  return url.host;
}

function handlerFor(host) {
  return handlers[host] ?? handlers[`https://${host}`] ?? handlers[`http://${host}`];
}

async function stubFetch(input, init) {
  const host = hostOf(input);
  const handler = handlerFor(host);
  if (typeof handler !== "function") {
    throw new Error(
      `fetch stub: no handler for host ${host}. Refusing a real network call.`
    );
  }
  return handler(input, init);
}

/** Replace global fetch. `handlers` is keyed by host, such as "api.x.ai". */
export function installFetchStub(nextHandlers = {}) {
  if (!originalFetch || originalFetch === stubFetch) {
    originalFetch = globalThis.fetch;
  }
  handlers = nextHandlers;
  globalThis.fetch = stubFetch;
}

export function restoreFetch() {
  if (originalFetch && originalFetch !== stubFetch) {
    globalThis.fetch = originalFetch;
  }
  originalFetch = undefined;
  handlers = {};
}
