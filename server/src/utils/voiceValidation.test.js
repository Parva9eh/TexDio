import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assertValidVoiceLanguage,
  isAllowedLocale,
  isAllowedVoice,
} from "./voiceValidation.js";

describe("voiceValidation", () => {
  it("accepts a known voice+locale pair", () => {
    const result = assertValidVoiceLanguage("en-US-JennyNeural", "en-US");
    assert.deepEqual(result, {
      voice: "en-US-JennyNeural",
      language: "en-US",
    });
  });

  it("rejects unknown voice", () => {
    assert.throws(
      () => assertValidVoiceLanguage("evil-voice", "en-US"),
      (err) => err.status === 400 && /supported voice/i.test(err.message)
    );
  });

  it("rejects voice that does not match language", () => {
    assert.throws(
      () => assertValidVoiceLanguage("en-US-JennyNeural", "fr-FR"),
      (err) => err.status === 400
    );
  });

  it("rejects SSML-injection style voice names", () => {
    assert.throws(
      () =>
        assertValidVoiceLanguage(
          'en-US-JennyNeural"/><break time="10s"/>',
          "en-US"
        ),
      (err) => err.status === 400
    );
  });

  it("isAllowedLocale / isAllowedVoice helpers", () => {
    assert.equal(isAllowedLocale("en-US"), true);
    assert.equal(isAllowedLocale("xx-YY"), false);
    assert.equal(isAllowedVoice("en-US-JennyNeural"), true);
    assert.equal(isAllowedVoice("nope"), false);
  });
});
