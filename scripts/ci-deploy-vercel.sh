#!/usr/bin/env bash
# Deploy the Vite client to Vercel production from CI (or locally).
# Expects: VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID
# Run from repo root.
#
# VITE_API_URL must be an absolute URL ending in /api (e.g. https://YOUR-API.onrender.com/api).
# It is pulled from the Vercel project production env; without it the SPA POSTs to
# the static host and browsers report HTTP 405 on /api/jobs.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -z "${VERCEL_TOKEN:-}" || -z "${VERCEL_ORG_ID:-}" || -z "${VERCEL_PROJECT_ID:-}" ]]; then
  echo "Missing VERCEL_TOKEN / VERCEL_ORG_ID / VERCEL_PROJECT_ID" >&2
  exit 1
fi

npm ci --prefix client
export PATH="$ROOT/client/node_modules/.bin:$PATH"

if ! command -v vercel >/dev/null 2>&1; then
  npm install --global vercel@latest
fi

vercel pull --yes --environment=production --token="$VERCEL_TOKEN"

# Monorepo: ensure Vite entry is client/index.html
node <<'NODE'
const fs = require("fs");
const path = require("path");
const p = ".vercel/project.json";
if (!fs.existsSync(p)) {
  console.error("Missing .vercel/project.json after vercel pull");
  process.exit(1);
}
const j = JSON.parse(fs.readFileSync(p, "utf8"));
j.settings = j.settings || {};
j.settings.rootDirectory = "client";
fs.writeFileSync(p, JSON.stringify(j, null, 2));
const entry = path.join("client", "index.html");
if (!fs.existsSync(entry)) {
  console.error("Missing", entry);
  process.exit(1);
}
console.log("Using rootDirectory:", j.settings.rootDirectory);
NODE

# Load production env from vercel pull into this process + client/.env.production
# so Vite always inlines VITE_* (do not rely only on vercel build injection).
# Optional CI override: set secret/env VITE_API_URL on the GitHub Actions job.
node <<'NODE'
const fs = require("fs");
const path = require("path");

const envFile = ".vercel/.env.production.local";
if (!fs.existsSync(envFile)) {
  console.error("Missing", envFile, "after vercel pull — is the project linked?");
  process.exit(1);
}

const raw = fs.readFileSync(envFile, "utf8").replace(/^\uFEFF/, "");
const vars = {};
for (const line of raw.split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const eq = t.indexOf("=");
  if (eq < 1) continue;
  let key = t.slice(0, eq).trim();
  let val = t.slice(eq + 1).trim();
  if (key.startsWith("export ")) key = key.slice(7).trim();
  // Strip one layer of matching quotes (Vercel env pull uses double quotes)
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1);
  }
  val = val
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "")
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .trim();
  vars[key] = val;
}

const viteKeys = Object.keys(vars).filter((k) => k.startsWith("VITE_"));
console.log("Vercel production env keys (VITE_*):", viteKeys.join(", ") || "(none)");

// Prefer explicit CI override, then Vercel project env
let api = (process.env.VITE_API_URL || vars.VITE_API_URL || "").trim();
api = api.replace(/\/$/, "");

// Safe diagnostics (never print the full value — CI log redaction + privacy)
function shape(s) {
  if (!s) return { empty: true };
  return {
    length: s.length,
    startsWithHttp: /^https?:\/\//i.test(s),
    endsWithApi: /\/api$/i.test(s),
    hasWhitespace: /\s/.test(s),
    firstCodes: [...s.slice(0, 12)].map((c) => c.charCodeAt(0)).join(","),
  };
}
console.log("VITE_API_URL shape:", JSON.stringify(shape(api)));

if (!api) {
  console.error(
    "VITE_API_URL is not set on the Vercel project (Production).\n" +
      "Set it to https://YOUR-API.onrender.com/api then re-run deploy.\n" +
      "Without it, the client calls relative /api on Vercel and POSTs return 405."
  );
  process.exit(1);
}

// Relative /api is the classic misconfig that causes production HTTP 405
if (api === "/api" || api.startsWith("/api/") || api === "api") {
  console.error(
    "VITE_API_URL is set to a relative path (" +
      api +
      "). That makes the browser POST to the Vercel static host → HTTP 405.\n" +
      "Set Vercel Production env VITE_API_URL to your Render URL, e.g.\n" +
      "  https://YOUR-API.onrender.com/api"
  );
  process.exit(1);
}

// Allow host-only values (common misconfig): api.example.com or api.example.com/api
if (!/^https?:\/\//i.test(api)) {
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(api)) {
    console.log("Prepending https:// to host-only VITE_API_URL");
    api = `https://${api}`;
  } else {
    console.error(
      "VITE_API_URL must be an absolute URL like https://YOUR-API.onrender.com/api"
    );
    console.error("Shape was:", JSON.stringify(shape(api)));
    process.exit(1);
  }
}

let normalized;
try {
  const u = new URL(api);
  // Ensure path ends with /api (Render mounts Express under /api)
  let p = u.pathname.replace(/\/$/, "") || "";
  if (!p.endsWith("/api")) {
    p = `${p}/api`.replace(/\/{2,}/g, "/");
    if (!p.startsWith("/")) p = `/${p}`;
  }
  u.pathname = p;
  u.search = "";
  u.hash = "";
  normalized = u.toString().replace(/\/$/, "");
} catch (err) {
  console.error("VITE_API_URL is not a valid URL:", err.message);
  process.exit(1);
}

// Write client env so `vite build` (via vercel build) definitely sees it
const clientEnv = path.join("client", ".env.production");
const lines = [
  `# Generated by scripts/ci-deploy-vercel.sh — do not commit`,
  `VITE_API_URL=${normalized}`,
];
for (const [k, v] of Object.entries(vars)) {
  if (k.startsWith("VITE_") && k !== "VITE_API_URL" && v) {
    lines.push(`${k}=${v}`);
  }
}
fs.writeFileSync(clientEnv, lines.join("\n") + "\n", "utf8");

fs.writeFileSync(
  ".vercel/vite-api-base.env",
  `VITE_API_URL=${normalized}\n`,
  "utf8"
);

const host = new URL(normalized).host;
console.log(
  "Using API host:",
  host,
  "| path:",
  new URL(normalized).pathname,
  "| written to client/.env.production"
);
NODE

set -a
# shellcheck disable=SC1091
source .vercel/vite-api-base.env
set +a
export VITE_API_URL

vercel build --prod --token="$VERCEL_TOKEN"

# Fail closed if the built bundle still defaults to relative /api
node <<'NODE'
const fs = require("fs");
const path = require("path");

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, acc);
    else if (name.endsWith(".js")) acc.push(p);
  }
  return acc;
}

const api = process.env.VITE_API_URL.replace(/\/$/, "");
const host = new URL(api).host;
const roots = [
  path.join(".vercel", "output", "static"),
  path.join("client", "dist"),
];
let foundHost = false;
let suspiciousRelative = false;
for (const root of roots) {
  for (const file of walk(root)) {
    const s = fs.readFileSync(file, "utf8");
    if (s.includes(host)) foundHost = true;
    // normalizeApiBase default "/api" when env missing — crude but useful
    if (
      s.includes('F_("")') ||
      s.includes("F_(void 0)") ||
      s.includes("F_(undefined)")
    ) {
      suspiciousRelative = true;
    }
  }
}

if (!foundHost) {
  console.error(
    "Built client JS does not contain API host",
    host + ".",
    "VITE_API_URL was not inlined — aborting deploy."
  );
  process.exit(1);
}
if (suspiciousRelative) {
  console.warn("Warning: bundle may still reference empty API base.");
}
console.log("Verified API host is present in client bundle:", host);
NODE

vercel deploy --prebuilt --prod --token="$VERCEL_TOKEN"
