import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  signDownloadAccess,
  verifyDownloadAccess,
  buildSignedQuery,
  DOWNLOAD_TTL_MS,
} from "./signedUrl.js";

describe("signedUrl", () => {
  const token = "a".repeat(48);
  const jobId = "job-123";

  it("accepts a valid signature before expiry", () => {
    const exp = Date.now() + 60_000;
    const sig = signDownloadAccess(token, jobId, "audio", exp);
    assert.equal(verifyDownloadAccess(token, jobId, "audio", exp, sig), true);
  });

  it("rejects expired signatures", () => {
    const exp = Date.now() - 1000;
    const sig = signDownloadAccess(token, jobId, "audio", exp);
    assert.equal(verifyDownloadAccess(token, jobId, "audio", exp, sig), false);
  });

  it("rejects wrong resource or token", () => {
    const exp = Date.now() + 60_000;
    const sig = signDownloadAccess(token, jobId, "audio", exp);
    assert.equal(verifyDownloadAccess(token, jobId, "image", exp, sig), false);
    assert.equal(verifyDownloadAccess("b".repeat(48), jobId, "audio", exp, sig), false);
  });

  it("buildSignedQuery includes exp and sig", () => {
    const q = buildSignedQuery(token, jobId, "text");
    assert.ok(q.exp);
    assert.ok(q.sig);
    assert.equal(q.resource, "text");
    assert.ok(Number(q.exp) > Date.now());
    assert.ok(Number(q.exp) <= Date.now() + DOWNLOAD_TTL_MS + 1000);
  });
});
