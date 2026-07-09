import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { publicJob, publicJobWithOwner } from "./publicJob.js";

const sampleJob = {
  id: "job-1",
  ownerToken: "secret-owner-token",
  shareToken: "secret-share-token",
  shareExpiresAt: "2099-01-01T00:00:00.000Z",
  status: "ready",
  sourceType: "upload",
  text: "Hello",
  detectedLanguage: "en",
  ocrWords: [],
  imageFileName: "photo.jpg",
  translatedText: null,
  targetLanguage: null,
  voice: null,
  audioReady: false,
  error: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("publicJob", () => {
  it("never exposes shareToken or ownerToken", () => {
    const view = publicJob(sampleJob);
    assert.equal(view.shareToken, undefined);
    assert.equal(view.ownerToken, undefined);
    assert.equal(view.id, "job-1");
    assert.equal(view.text, "Hello");
    assert.equal(view.hasImage, true);
  });

  it("includes ownerToken only via publicJobWithOwner", () => {
    const view = publicJobWithOwner(sampleJob);
    assert.equal(view.ownerToken, "secret-owner-token");
    assert.equal(view.shareToken, undefined);
  });
});
