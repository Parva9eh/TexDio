import assert from "node:assert/strict";
import { afterEach, describe, mock, test } from "node:test";
import { clearRateLimitBuckets, createRateLimiter } from "../src/middleware/rateLimit.js";

function fakeRes() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

describe("rate limiter memory window", { concurrency: false }, () => {
  afterEach(() => {
    mock.restoreAll();
    clearRateLimitBuckets();
    delete process.env.REDIS_URL;
  });

  test("the fourth request in a window is rejected", async () => {
    const now = 1_700_000_000_000;
    mock.method(Date, "now", () => now);
    const limiter = createRateLimiter({
      windowMs: 60_000,
      max: 3,
      scope: "unit-window",
      message: "Too many requests. Please wait a moment and try again.",
    });

    for (let i = 0; i < 3; i += 1) {
      const res = fakeRes();
      let nexted = false;
      await limiter({ ip: "203.0.113.5" }, res, () => {
        nexted = true;
      });
      assert.equal(nexted, true);
      assert.equal(res.statusCode, 200);
    }

    const blocked = fakeRes();
    let passed = false;
    await limiter({ ip: "203.0.113.5" }, blocked, () => {
      passed = true;
    });
    assert.equal(passed, false);
    assert.equal(blocked.statusCode, 429);
    assert.equal(blocked.body.error, "Too many requests. Please wait a moment and try again.");
  });
});
