import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { speakExplanation } from "../src/services/clarifySpeech.js";
import { installFetchStub, restoreFetch } from "./helpers/fetchStub.js";

describe("grok read aloud", { concurrency: false }, () => {
  afterEach(() => {
    restoreFetch();
    delete process.env.XAI_API_KEY;
  });

  test("the request asks for the configured voice and keeps the text out of the log", async () => {
    process.env.XAI_API_KEY = "test-key-should-not-log";
    let body;
    let url;
    installFetchStub({
      "api.x.ai": async (input, init) => {
        url = typeof input === "string" ? input : input.url;
        body = JSON.parse(init.body);
        assert.equal(init.headers.Authorization, "Bearer test-key-should-not-log");
        return new Response(Buffer.from("audio"), {
          status: 200,
          headers: { "content-type": "audio/mpeg" },
        });
      },
    });
    const logs = [];
    const original = console.error;
    console.error = (...args) => logs.push(args.map(String).join(" "));
    try {
      const spoken = await speakExplanation({
        text: "Private sentence about the bill.",
        language: "en-CA",
      });
      assert.equal(url, "https://api.x.ai/v1/tts");
      assert.deepEqual(body, {
        text: "Private sentence about the bill.",
        voice_id: "liora",
        language: "en",
        text_normalization: true,
      });
      assert.equal(spoken.mime, "audio/mpeg");
      assert.equal(logs.join("\n").includes("Private sentence"), false);
      assert.equal(logs.join("\n").includes("test-key"), false);
    } finally {
      console.error = original;
    }
  });

  test("a missing key, a bad status, a timeout, and a non-audio body are mapped", async () => {
    const missing = await speakExplanation({ text: "Hello there.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(missing.status, 503);
    assert.match(missing.message, /isn't available right now/);

    process.env.XAI_API_KEY = "test-key";
    installFetchStub({
      "api.x.ai": async () => new Response("no", { status: 429 }),
    });
    const limited = await speakExplanation({ text: "Hello there.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(limited.status, 429);

    installFetchStub({
      "api.x.ai": async () => new Response("no", { status: 500 }),
    });
    const failed = await speakExplanation({ text: "Hello there.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(failed.status, 502);

    installFetchStub({
      "api.x.ai": async () => {
        const err = new Error("timed out");
        err.name = "TimeoutError";
        throw err;
      },
    });
    const timeout = await speakExplanation({ text: "Hello there.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(timeout.status, 504);

    installFetchStub({
      "api.x.ai": async () => {
        throw new TypeError("socket");
      },
    });
    const network = await speakExplanation({ text: "Hello there.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(network.status, 502);

    installFetchStub({
      "api.x.ai": async () =>
        new Response("{}", { status: 200, headers: { "content-type": "application/json" } }),
    });
    const notAudio = await speakExplanation({ text: "Hello there.", language: "en-CA" }).then(
      () => null,
      (err) => err
    );
    assert.equal(notAudio.status, 502);
  });
});
