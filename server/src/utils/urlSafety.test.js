import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { assertSafeImageUrl } from "./urlSafety.js";

describe("urlSafety", () => {
  it("allows public https URLs", () => {
    const url = assertSafeImageUrl("https://example.com/photo.jpg");
    assert.equal(url, "https://example.com/photo.jpg");
  });

  it("blocks localhost and loopback", () => {
    assert.throws(() => assertSafeImageUrl("http://localhost/x.png"), (e) => e.status === 400);
    assert.throws(() => assertSafeImageUrl("http://127.0.0.1/x.png"), (e) => e.status === 400);
  });

  it("blocks private IPv4 ranges", () => {
    assert.throws(() => assertSafeImageUrl("http://10.0.0.5/a.jpg"), (e) => e.status === 400);
    assert.throws(() => assertSafeImageUrl("http://192.168.1.1/a.jpg"), (e) => e.status === 400);
    assert.throws(() => assertSafeImageUrl("http://172.16.0.1/a.jpg"), (e) => e.status === 400);
  });

  it("blocks link-local and ULA IPv6", () => {
    assert.throws(() => assertSafeImageUrl("http://[::1]/img.png"), (e) => e.status === 400);
    assert.throws(() => assertSafeImageUrl("http://[fe80::1]/img.png"), (e) => e.status === 400);
  });

  it("blocks non-http schemes", () => {
    assert.throws(() => assertSafeImageUrl("file:///etc/passwd"), (e) => e.status === 400);
    assert.throws(() => assertSafeImageUrl("ftp://example.com/a.jpg"), (e) => e.status === 400);
  });

  it("blocks .local / .internal hosts", () => {
    assert.throws(() => assertSafeImageUrl("http://printer.local/scan.png"), (e) => e.status === 400);
  });
});
