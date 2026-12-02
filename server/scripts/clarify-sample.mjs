import { config as loadEnv } from "dotenv";
import path from "path";
import { readFile, writeFile } from "fs/promises";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.join(__dirname, "../.env") });

const letterPath = process.argv[2];
const language = process.argv[3] || "en-CA";

if (!letterPath) {
  console.error("Usage: npm run clarify:sample -- path/to/letter.txt [language]");
  process.exit(1);
}

if (!process.env.XAI_API_KEY?.trim()) {
  console.error("Add XAI_API_KEY to server/.env, then run this again.");
  process.exit(1);
}

const { clarifyText } = await import("../src/services/clarifyService.js");
const text = await readFile(letterPath, "utf8");

try {
  const result = await clarifyText({ text, language });
  const json = JSON.stringify(result, null, 2);
  console.log(json);
  const outPath = letterPath.replace(/\.txt$/i, "") + ".result.json";
  await writeFile(outPath, json + "\n", "utf8");
  console.error(`Saved ${outPath}`);
} catch (err) {
  console.error(err?.message || "Clarify failed");
  if (err?.status) console.error(`status ${err.status}`);
  if (err?.code) console.error(`code ${err.code}`);
  if (err?.detail) console.error(`detail ${err.detail}`);
  process.exit(1);
}
