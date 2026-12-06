import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { speechRoute } from "../src/services/clarifySpeech.js";
import { installFetchStub, restoreFetch } from "./helpers/fetchStub.js";
import { startClarifyApp } from "./helpers/clarifyApp.js";

/**
 * Routing quirks pinned as they work today. Right-to-left Listen uses the
 * male Azure voice only for the full fa-IR tag. A bare tag or a nearby
 * region falls through to the first female voice for that language family.
 */
describe("clarify speak routing", { concurrency: false }, () => {
  afterEach(() => {
    restoreFetch();
    delete process.env.XAI_API_KEY;
  });

  test("known tags stay on their current provider", () => {
    assert.deepEqual(speechRoute("en-CA"), { provider: "grok", language: "en" });
    assert.deepEqual(speechRoute("fa-IR"), {
      provider: "azure",
      voice: "fa-IR-FaridNeural",
      locale: "fa-IR",
    });
    assert.deepEqual(speechRoute("FA-ir").voice, "fa-IR-FaridNeural");
    assert.equal(speechRoute("nl-NL"), null);
    assert.equal(speechRoute("en").voice, "en-US-JennyNeural");
    assert.equal(speechRoute("fa").voice, "fa-IR-DilaraNeural");
    assert.equal(speechRoute("en-GB").voice, "en-US-JennyNeural");
    assert.equal(speechRoute("pt-PT").voice, "pt-BR-FranciscaNeural");
    assert.equal(speechRoute("ar-EG").voice, "ar-SA-ZariyahNeural");
  });

  test("an unsupported language is rejected and a grok voice is not stored", async () => {
    process.env.XAI_API_KEY = "test-key";
    installFetchStub({
      "api.x.ai": async () =>
        new Response(Buffer.from("audio"), {
          status: 200,
          headers: { "content-type": "audio/mpeg; charset=utf-8" },
        }),
    });
    const app = await startClarifyApp({ maxPerHour: 20, speakMaxPerHour: 20 });
    try {
      const missing = await fetch(`${app.base}/api/clarify/speak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "Hello there.", language: "nl-NL" }),
      });
      assert.equal(missing.status, 400);
      assert.equal(
        (await missing.json()).error,
        "Read aloud isn't available for that language."
      );

      const tooLong = await fetch(`${app.base}/api/clarify/speak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "a".repeat(3001), language: "en-CA" }),
      });
      assert.equal(tooLong.status, 400);
      assert.match((await tooLong.json()).error, /too long to read aloud/);

      const spoken = await fetch(`${app.base}/api/clarify/speak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "Hello there.", language: "en-CA" }),
      });
      assert.equal(spoken.status, 200);
      assert.equal(spoken.headers.get("content-type"), "audio/mpeg");
      assert.equal(spoken.headers.get("cache-control"), "no-store");
    } finally {
      await app.close();
    }
  });
});
