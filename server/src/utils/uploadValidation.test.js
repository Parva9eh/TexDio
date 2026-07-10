import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { assertAllowedImageUpload } from "./uploadValidation.js";

describe("uploadValidation", () => {
  it("accepts jpeg/png with matching mime", () => {
    assert.equal(
      assertAllowedImageUpload({ name: "a.jpg", mimetype: "image/jpeg" }),
      true
    );
    assert.equal(
      assertAllowedImageUpload({ name: "a.PNG", mimetype: "image/png" }),
      true
    );
  });

  it("rejects non-image extensions", () => {
    assert.throws(
      () => assertAllowedImageUpload({ name: "evil.exe", mimetype: "application/octet-stream" }),
      (e) => e.status === 400
    );
  });

  it("rejects image mime with wrong extension", () => {
    assert.throws(
      () => assertAllowedImageUpload({ name: "x.pdf", mimetype: "image/png" }),
      (e) => e.status === 400
    );
  });
});
