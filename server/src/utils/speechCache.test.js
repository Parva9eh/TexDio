import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSpeechCacheKey } from "./speechCache.js";

describe("speechCache", () => {
  it("is stable for the same inputs", () => {
    const a = buildSpeechCacheKey({
      text: "Hello\nworld",
      voice: "en-US-JennyNeural",
      language: "en-US",
    });
    const b = buildSpeechCacheKey({
      text: "Hello\nworld",
      voice: "en-US-JennyNeural",
      language: "en-US",
    });
    assert.equal(a, b);
    assert.match(a, /^[a-f0-9]{64}$/);
  });

  it("changes when voice or language changes", () => {
    const base = {
      text: "Hello",
      voice: "en-US-JennyNeural",
      language: "en-US",
    };
    const a = buildSpeechCacheKey(base);
    const b = buildSpeechCacheKey({ ...base, voice: "en-US-GuyNeural" });
    const c = buildSpeechCacheKey({ ...base, language: "en-CA" });
    assert.notEqual(a, b);
    assert.notEqual(a, c);
  });

  it("normalizes whitespace the same way speech does", () => {
    const a = buildSpeechCacheKey({
      text: "Hello   world",
      voice: "en-US-JennyNeural",
      language: "en-US",
    });
    const b = buildSpeechCacheKey({
      text: "Hello world",
      voice: "en-US-JennyNeural",
      language: "en-US",
    });
    assert.equal(a, b);
  });
});
