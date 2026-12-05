import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { setRateLimitConsumeForTests } from "../src/middleware/rateLimit.js";
import { installFetchStub, restoreFetch } from "./helpers/fetchStub.js";
import { startClarifyApp } from "./helpers/clarifyApp.js";

function post(base, path, body) {
  return fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function audioHandler(calls) {
  return async () => {
    calls.count += 1;
    return new Response(Buffer.from("audio"), {
      status: 200,
      headers: { "content-type": "audio/mpeg" },
    });
  };
}

describe("clarify paid limits", { concurrency: false }, () => {
test("explain and Listen use separate hourly buckets, and a rejected request still counts", async () => {
  const app = await startClarifyApp({ maxPerHour: 1, speakMaxPerHour: 2 });
  try {
    assert.equal((await post(app.base, "/api/clarify", {})).status, 400);
    assert.equal((await post(app.base, "/api/clarify", {})).status, 429);

    assert.equal((await post(app.base, "/api/clarify/speak", { text: "" })).status, 400);
    assert.equal((await post(app.base, "/api/clarify/speak", { text: "" })).status, 400);
    assert.equal((await post(app.base, "/api/clarify/speak", { text: "" })).status, 429);
  } finally {
    await app.close();
  }
});

test("the hourly cap falls back to 20 when the env is unset", async () => {
  const app = await startClarifyApp();
  try {
    for (let i = 0; i < 20; i += 1) {
      assert.equal((await post(app.base, "/api/clarify", {})).status, 400);
    }
    assert.equal((await post(app.base, "/api/clarify", {})).status, 429);
  } finally {
    await app.close();
  }
});

test("Listen accepts 3000 characters and rejects 3001", async () => {
  const calls = { count: 0 };
  process.env.XAI_API_KEY = "test-key";
  installFetchStub({ "api.x.ai": audioHandler(calls) });
  const app = await startClarifyApp({ maxPerHour: 10 });
  try {
    const accepted = await post(app.base, "/api/clarify/speak", {
      text: "a".repeat(3000),
      language: "en-US",
    });
    assert.equal(accepted.status, 200);
    assert.equal(calls.count, 1);

    const rejected = await post(app.base, "/api/clarify/speak", {
      text: "a".repeat(3001),
      language: "en-US",
    });
    assert.equal(rejected.status, 400);
    assert.match((await rejected.json()).error, /too long to read aloud/);
    assert.equal(calls.count, 1);
  } finally {
    restoreFetch();
    delete process.env.XAI_API_KEY;
    await app.close();
  }
});

test("a set daily cap stops the next paid call without calling out", async () => {
  const calls = { count: 0 };
  process.env.XAI_API_KEY = "test-key";
  installFetchStub({ "api.x.ai": audioHandler(calls) });
  const app = await startClarifyApp({ maxPerHour: 10, dailyMax: 1 });
  try {
    assert.equal((await post(app.base, "/api/clarify/speak", { text: "" })).status, 400);
    assert.equal(calls.count, 0);

    const first = await post(app.base, "/api/clarify/speak", {
      text: "Hello there",
      language: "en-US",
    });
    assert.equal(first.status, 200);
    assert.equal(calls.count, 1);

    const second = await post(app.base, "/api/clarify/speak", {
      text: "Hello again",
      language: "en-US",
    });
    assert.equal(second.status, 503);
    assert.match((await second.json()).error, /tomorrow/);
    assert.equal(calls.count, 1);
  } finally {
    restoreFetch();
    delete process.env.XAI_API_KEY;
    await app.close();
  }
});

test("an unset daily cap does not stop paid calls", async () => {
  const calls = { count: 0 };
  process.env.XAI_API_KEY = "test-key";
  installFetchStub({ "api.x.ai": audioHandler(calls) });
  const app = await startClarifyApp({ maxPerHour: 10 });
  try {
    for (const text of ["Hello there", "Hello again"]) {
      const response = await post(app.base, "/api/clarify/speak", {
        text,
        language: "en-US",
      });
      assert.equal(response.status, 200);
    }
    assert.equal(calls.count, 2);
  } finally {
    restoreFetch();
    delete process.env.XAI_API_KEY;
    await app.close();
  }
});

test("a clarify route fails closed when the rate-limit store throws", async () => {
  setRateLimitConsumeForTests(async () => {
    throw new Error("redis down");
  });
  const app = await startClarifyApp({ maxPerHour: 5 });
  try {
    const response = await post(app.base, "/api/clarify/speak", {
      text: "Hello there",
      language: "en-US",
    });
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /temporarily unavailable/);
  } finally {
    setRateLimitConsumeForTests(null);
    await app.close();
  }
});
});
