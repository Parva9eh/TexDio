import { createRequire } from "module";

const require = createRequire(import.meta.url);

/** Single ESM-friendly entry for the CJS archiver package. */
export function createArchiver(format = "zip", options = {}) {
  const archiver = require("archiver");
  return archiver(format, options);
}
