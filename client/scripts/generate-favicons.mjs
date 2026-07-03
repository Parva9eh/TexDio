import { readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";
import toIco from "to-ico";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const publicDir = join(root, "public");
const sourceSvg = readFileSync(
  join(root, "src/assets/icons/texdio.svg"),
  "utf8"
);

const faviconSvg = sourceSvg.replace(
  /<svg([^>]*)>/,
  '<svg$1><rect width="192" height="192" fill="#1a237e"/>'
);

writeFileSync(join(publicDir, "favicon.svg"), faviconSvg);

const rasterSizes = [16, 32, 48, 180];
const pngBuffers = await Promise.all(
  rasterSizes.map((size) =>
    sharp(Buffer.from(faviconSvg)).resize(size, size).png().toBuffer()
  )
);

writeFileSync(join(publicDir, "favicon.ico"), await toIco(pngBuffers.slice(0, 3)));
writeFileSync(join(publicDir, "apple-touch-icon.png"), pngBuffers[3]);

console.log("Generated favicon.svg, favicon.ico, and apple-touch-icon.png");