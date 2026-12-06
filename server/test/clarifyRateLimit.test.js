import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { installFetchStub, restoreFetch } from "./helpers/fetchStub.js";
import { startClarifyApp } from "./helpers/clarifyApp.js";

function post(base) {
  return fetch(`${base}/api/clarify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
}

describe("clarify hourly cap", { concurrency: false }, () => {
  test("the fourth request is limited, and a validation failure still counts", async () => {
    const app = await startClarifyApp({ maxPerHour: 3 });
    try {
      assert.equal((await post(app.base)).status, 400);
      assert.equal((await post(app.base)).status, 400);
      assert.equal((await post(app.base)).status, 400);
      const limited = await post(app.base);
      assert.equal(limited.status, 429);
      assert.equal(
        (await limited.json()).error,
        "Clarify limit reached for this hour. Please try again later."
      );
    } finally {
      await app.close();
    }
  });

  test("unset, blank, and non-positive caps fall back to 20, and 7 is kept", async () => {
    for (const maxPerHour of [undefined, "", "abc", 0, -5]) {
      const app = await startClarifyApp({ maxPerHour });
      try {
        for (let i = 0; i < 20; i += 1) {
          assert.equal((await post(app.base)).status, 400);
        }
        assert.equal((await post(app.base)).status, 429);
      } finally {
        await app.close();
      }
    }

    const seven = await startClarifyApp({ maxPerHour: 7 });
    try {
      for (let i = 0; i < 7; i += 1) {
        assert.equal((await post(seven.base)).status, 400);
      }
      assert.equal((await post(seven.base)).status, 429);
    } finally {
      await seven.close();
    }
  });

  test("explain and Listen do not share a bucket", async () => {
    process.env.XAI_API_KEY = "test-key";
    installFetchStub({
      "api.x.ai": async () =>
        new Response(Buffer.from("audio"), {
          status: 200,
          headers: { "content-type": "audio/mpeg" },
        }),
    });
    const app = await startClarifyApp({ maxPerHour: 1, speakMaxPerHour: 1 });
    try {
      assert.equal((await post(app.base)).status, 400);
      assert.equal((await post(app.base)).status, 429);
      const spoken = await fetch(`${app.base}/api/clarify/speak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "Hello there.", language: "en-CA" }),
      });
      assert.equal(spoken.status, 200);
    } finally {
      restoreFetch();
      delete process.env.XAI_API_KEY;
      await app.close();
    }
  });
});
