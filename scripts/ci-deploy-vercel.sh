#!/usr/bin/env bash
# Deploy the Vite client to Vercel production from CI (or locally).
# Expects: VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID
# Run from repo root.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -z "${VERCEL_TOKEN:-}" || -z "${VERCEL_ORG_ID:-}" || -z "${VERCEL_PROJECT_ID:-}" ]]; then
  echo "Missing VERCEL_TOKEN / VERCEL_ORG_ID / VERCEL_PROJECT_ID" >&2
  exit 1
fi

export NODE_ENV="${NODE_ENV:-development}"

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

vercel build --prod --token="$VERCEL_TOKEN"
vercel deploy --prebuilt --prod --token="$VERCEL_TOKEN"
