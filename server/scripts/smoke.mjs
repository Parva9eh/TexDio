#!/usr/bin/env node
/**
 * API smoke test against a running server (default http://localhost:8080).
 *
 * Usage:
 *   node server/scripts/smoke.mjs
 *   API_BASE=http://localhost:8080/api node server/scripts/smoke.mjs
 */
import crypto from "crypto";

const API = (process.env.API_BASE || "http://localhost:8080/api").replace(
  /\/$/,
  ""
);

let passed = 0;
let failed = 0;
const results = [];

function ok(name, detail = "") {
  passed += 1;
  results.push(`PASS  ${name}${detail ? " — " + detail : ""}`);
}
function fail(name, detail = "") {
  failed += 1;
  results.push(`FAIL  ${name}${detail ? " — " + detail : ""}`);
}

async function json(path, opts = {}) {
  const res = await fetch(`${API}${path}`, opts);
  const body = await res.json().catch(() => null);
  return { res, body };
}

function sign(ownerToken, jobId, resource, exp) {
  return crypto
    .createHmac("sha256", ownerToken)
    .update(`${jobId}:${resource}:${exp}`)
    .digest("hex");
}

console.log(`=== TexDio smoke test (${API}) ===\n`);

// Health
{
  const { res, body } = await json("/health");
  if (res.ok && body?.status === "ok") ok("GET /health");
  else fail("GET /health", `status=${res.status}`);
}

// Regions
{
  const { res, body } = await json("/regions");
  if (res.ok && Array.isArray(body) && body.length > 0) {
    ok("GET /regions", `${body.length} voices`);
  } else fail("GET /regions");
}

// Create text job
let jobId;
let ownerToken;
{
  const { res, body } = await json("/jobs/text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: "Smoke test sentence for TexDio signed downloads.",
    }),
  });
  jobId = body?.id;
  ownerToken = body?.ownerToken;
  if (res.status === 201 && jobId && ownerToken) {
    ok("POST /jobs/text", `id=${jobId.slice(0, 8)}…`);
  } else fail("POST /jobs/text", `status=${res.status}`);
  if (body && !("shareToken" in body)) ok("No shareToken on create");
  else fail("shareToken leaked on create");
}

// Auth: no token
{
  const { res } = await json(`/jobs/${jobId}`);
  if (res.status === 403) ok("GET job without auth → 403");
  else fail("GET job without auth", `status=${res.status}`);
}

// Auth: owner header
{
  const { res, body } = await json(`/jobs/${jobId}`, {
    headers: { "X-Job-Owner-Token": ownerToken },
  });
  if (res.ok && body?.id === jobId) ok("GET job with owner header");
  else fail("GET job with owner header", `status=${res.status}`);
}

// Auth: raw ownerToken query rejected
{
  const { res } = await json(
    `/jobs/${jobId}/text/download?ownerToken=${encodeURIComponent(ownerToken)}`
  );
  if (res.status === 403) ok("Raw ownerToken query → 403");
  else fail("Raw ownerToken query still accepted", `status=${res.status}`);
}

// Auth: signed download query
{
  const exp = Date.now() + 60_000;
  const sig = sign(ownerToken, jobId, "text", exp);
  const res = await fetch(
    `${API}/jobs/${jobId}/text/download?exp=${exp}&sig=${sig}&resource=text`
  );
  if (res.ok) ok("Signed text download → 200");
  else fail("Signed text download", `status=${res.status}`);
}

// Voice allowlist
{
  const { res } = await json(`/jobs/${jobId}/speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Job-Owner-Token": ownerToken,
    },
    body: JSON.stringify({
      voice: 'evil"/><break/>',
      language: "en-US",
    }),
  });
  if (res.status === 400) ok("Invalid voice rejected");
  else fail("Invalid voice", `status=${res.status}`);
}

// Upload allowlist (non-image)
{
  const form = new FormData();
  form.append(
    "file",
    new Blob(["not-an-image"], { type: "text/plain" }),
    "notes.txt"
  );
  const res = await fetch(`${API}/jobs`, { method: "POST", body: form });
  if (res.status === 400) ok("Non-image upload rejected");
  else fail("Non-image upload", `status=${res.status}`);
}

console.log(results.join("\n"));
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
