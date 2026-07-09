import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assertTextWithinLimit,
  ABSOLUTE_MAX_TEXT_CHARS,
  getMaxTextChars,
} from "./textLimits.js";

describe("textLimits", () => {
  it("rejects empty text", () => {
    assert.throws(
      () => assertTextWithinLimit("   ", "text"),
      (err) => err.status === 400
    );
  });

  it("accepts normal text under the hard ceiling", () => {
    const result = assertTextWithinLimit("Hello world", "text");
    assert.equal(result, "Hello world");
  });

  it("always enforces absolute max", () => {
    assert.equal(ABSOLUTE_MAX_TEXT_CHARS, 50_000);
    assert.ok(getMaxTextChars() <= ABSOLUTE_MAX_TEXT_CHARS);

    const huge = "a".repeat(ABSOLUTE_MAX_TEXT_CHARS + 1);
    assert.throws(
      () => assertTextWithinLimit(huge, "text"),
      (err) => err.status === 413
    );
  });
});
