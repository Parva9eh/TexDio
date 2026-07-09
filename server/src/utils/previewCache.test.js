import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  setCachedVoicePreview,
  getCachedVoicePreview,
  clearPreviewCacheMemory,
  getPreviewCacheSize,
  PREVIEW_CACHE_MAX_ENTRIES,
} from "./previewCache.js";

describe("previewCache eviction", () => {
  beforeEach(() => {
    clearPreviewCacheMemory();
  });

  it("stores and retrieves a preview", async () => {
    const buf = Buffer.from("wav-bytes");
    await setCachedVoicePreview("en-US-JennyNeural", "en-US", buf);
    const hit = await getCachedVoicePreview("en-US-JennyNeural", "en-US");
    assert.ok(hit);
    assert.equal(hit.toString(), "wav-bytes");
  });

  it("evicts oldest entries beyond max", async () => {
    for (let i = 0; i < PREVIEW_CACHE_MAX_ENTRIES + 3; i++) {
      await setCachedVoicePreview(`voice-${i}`, "en-US", Buffer.from(String(i)));
    }
    assert.ok(getPreviewCacheSize() <= PREVIEW_CACHE_MAX_ENTRIES);
  });
});
