import { Buffer } from "node:buffer";

export const SERVICE_DOWN =
  "We can't reach the service right now. Wait a minute and try again. Your text is still here.";

export const LIMIT_UNKNOWN =
  "You've used all your tries for this hour. No return time was given.";

export const CHECK_MESSAGE =
  "Tick the box that says “I have covered personal info, or this is a sample.”";

export const RESULT = {
  documentType: "utility bill",
  from: "Northshore Power",
  summary: "This bill says $86.40 is due on March 15, 2026.",
  actions: [
    {
      step: "The text says this amount is due.",
      sourceQuote: "Total amount due: $86.40",
    },
  ],
  deadlines: [
    {
      date: "March 15, 2026",
      whatHappens: "Payment date written on the bill",
      sourceQuote: "Pay by March 15, 2026",
    },
  ],
  amounts: [
    {
      amount: "$86.40",
      whatFor: "Total on the bill",
      sourceQuote: "Total amount due: $86.40",
    },
  ],
  contacts: [],
  unclear: [],
  unconfirmed: [{ kind: "action", sourceQuote: "Please ignore this line" }],
};

export const EMPTY_RESULT = {
  documentType: "note",
  from: null,
  summary: "A short note with nothing else to do.",
  actions: [],
  deadlines: [],
  amounts: [],
  contacts: [],
  unclear: [],
  unconfirmed: [],
};

export function silentWav(seconds = 0.2, sampleRate = 8000) {
  const samples = Math.max(1, Math.floor(seconds * sampleRate));
  const data = Buffer.alloc(samples * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

function ndjson(result) {
  return `${JSON.stringify({ stage: "writing" })}\n${JSON.stringify({ result })}\n`;
}

// Alert and status copy is the element text. Those roles do not expose it as an accessible name.
export function liveText(page, role, text) {
  return page.getByRole(role).filter({ hasText: text });
}

export async function mockApi(page, options = {}) {
  const calls = { clarify: [], speak: [] };
  const result = options.result ?? RESULT;

  // Match the API path only. A "**/api/**" glob also aborts /src/api/client.js.
  await page.route((url) => url.pathname.startsWith("/api/"), (route) => route.abort());

  await page.route("**/api/health", async (route) => {
    if (options.health === "abort") return route.abort();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        version: "2.0.0",
        audioFormat: "mp3",
        rateLimitStore: "memory",
        demoMode: options.health === "demo",
      }),
    });
  });

  await page.route("**/api/regions", async (route) => {
    if (options.regions === "fail") {
      return route.fulfill({ status: 500, contentType: "application/json", body: "{}" });
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "[]",
    });
  });

  await page.route("**/api/clarify/speak", async (route) => {
    calls.speak.push({
      headers: route.request().headers(),
      body: route.request().postDataJSON(),
    });
    if (options.speak) return options.speak(route, calls);
    await route.fulfill({
      status: 200,
      contentType: "audio/wav",
      body: silentWav(options.speakSeconds ?? 0.2),
    });
  });

  await page.route("**/api/clarify", async (route) => {
    const type = route.request().headers()["content-type"] || "";
    calls.clarify.push({
      headers: route.request().headers(),
      body: type.includes("application/json")
        ? route.request().postDataJSON()
        : route.request().postData(),
      contentType: type,
    });
    if (options.clarify) return options.clarify(route, calls);
    await route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: ndjson(result),
    });
  });

  return calls;
}

export async function pasteAndCheck(page, text = "Pay the amount by Friday.") {
  await page.goto("/?texligent");
  await page.getByRole("button", { name: "Paste text" }).click();
  await page.locator("#clarify-text").fill(text);
  await page.getByRole("button", { name: "Continue" }).click();
}

export async function clarify(page) {
  await page.getByRole("checkbox", { name: /covered personal info/ }).check();
  await page.getByRole("button", { name: "Clarify" }).click();
}
