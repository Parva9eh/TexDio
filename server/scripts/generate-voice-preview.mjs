import dotenv from "dotenv";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { synthesizeSpeechBuffer } from "../src/services/ttsService.js";
import { VOICE_PREVIEW_TEXT } from "../src/config/previewText.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });
const OUTPUT = path.resolve(
  __dirname,
  "../../client/public/samples/voice-preview-en-female.wav"
);

const VOICE = "en-US-JennyNeural";
const LOCALE = "en-US";

const buffer = await synthesizeSpeechBuffer(VOICE_PREVIEW_TEXT, VOICE, LOCALE);
await fs.mkdir(path.dirname(OUTPUT), { recursive: true });
await fs.writeFile(OUTPUT, buffer);
console.log(`Wrote ${OUTPUT} (${buffer.length} bytes)`);