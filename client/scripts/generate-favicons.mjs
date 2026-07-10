import { readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const publicDir = join(root, "public");

const sourceSvg = readFileSync(
  join(root, "src/assets/icons/texdio.svg"),
  "utf8"
);

/** Brand navy disc (not a square tile). */
const BG = "#0d1452";

/**
 * Circular badge radius in the 192×192 viewBox.
 * Leaves transparent padding outside so the favicon reads as a circle only.
 * 192/2 = 96; r=88 → ~8px transparent ring to the square edge.
 */
const DISC_RADIUS = 88;

/**
 * Scale the original mark (white circle + glyph) so it sits inside the navy
 * disc with a clear gap — not touching the disc edge or the square.
 */
const MARK_SCALE = 0.84;

let markBody = sourceSvg
  .replace(/^[\s\S]*?<svg[^>]*>/i, "")
  .replace(/<\/svg>\s*$/i, "")
  .replace(/#f{3,8}\b/gi, "#ffffff")
  .replace(/fill:\s*#ffffff/gi, "fill:#ffffff");

// Transparent canvas + round navy disc + light ring for contrast on dark chrome
// + original white logo (inset so it doesn't touch the disc edge)
const faviconSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" width="192" height="192">
  <circle cx="96" cy="96" r="${DISC_RADIUS}" fill="${BG}"/>
  <circle
    cx="96"
    cy="96"
    r="${DISC_RADIUS - 2.5}"
    fill="none"
    stroke="#90caf9"
    stroke-width="3"
    opacity="0.55"
  />
  <g transform="translate(96 96) scale(${MARK_SCALE}) translate(-96 -96)">
    ${markBody}
  </g>
</svg>
`;

// Same circular badge for favicon + in-app logo (Header / Footer)
const faviconSvgPath = join(publicDir, "favicon.svg");
const logoSvgPath = join(root, "src/assets/icons/texdio-logo.svg");
writeFileSync(faviconSvgPath, faviconSvg);
writeFileSync(logoSvgPath, faviconSvg);

const svgBuffer = readFileSync(faviconSvgPath);

/**
 * Rasterize circular favicon.svg with alpha preserved (transparent corners).
 */
async function raster(size) {
  const hiRes = Math.max(size * 8, 512);
  const isSmall = size <= 48;

  let pipeline = sharp(svgBuffer, { density: 600 })
    .ensureAlpha()
    .resize(hiRes, hiRes, {
      fit: "fill",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
      kernel: sharp.kernel.lanczos3,
    });

  if (isSmall) {
    pipeline = pipeline
      .linear(1.3, -(128 * 0.3))
      .modulate({ brightness: 1.08, saturation: 1.08 })
      .sharpen({ sigma: 1.1, m1: 1.2, m2: 0.6 });
  } else {
    pipeline = pipeline
      .linear(1.12, -(128 * 0.12))
      .modulate({ brightness: 1.04, saturation: 1.04 })
      .sharpen({ sigma: 0.6 });
  }

  return pipeline
    .resize(size, size, {
      fit: "fill",
      kernel: sharp.kernel.lanczos3,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
}

/** Multi-size .ico with PNG frames (alpha-friendly). */
function createPngIco(pngBySize) {
  const sizes = Object.keys(pngBySize)
    .map(Number)
    .sort((a, b) => a - b);
  const count = sizes.length;
  const headerSize = 6 + 16 * count;
  let offset = headerSize;
  const entries = sizes.map((size) => {
    const png = pngBySize[size];
    const entry = { size, png, offset };
    offset += png.length;
    return entry;
  });

  const buf = Buffer.alloc(offset);
  buf.writeUInt16LE(0, 0);
  buf.writeUInt16LE(1, 2);
  buf.writeUInt16LE(count, 4);

  let dir = 6;
  for (const e of entries) {
    buf[dir] = e.size >= 256 ? 0 : e.size;
    buf[dir + 1] = e.size >= 256 ? 0 : e.size;
    buf[dir + 2] = 0;
    buf[dir + 3] = 0;
    buf.writeUInt16LE(1, dir + 4);
    buf.writeUInt16LE(32, dir + 6);
    buf.writeUInt32LE(e.png.length, dir + 8);
    buf.writeUInt32LE(e.offset, dir + 12);
    e.png.copy(buf, e.offset);
    dir += 16;
  }
  return buf;
}

const icoSizes = [16, 32, 48];
const pngBySize = {};
for (const size of icoSizes) {
  pngBySize[size] = await raster(size);
}

const png32 = pngBySize[32];
const applePng = await raster(180);
const icoBuffer = createPngIco(pngBySize);

writeFileSync(join(publicDir, "favicon.ico"), icoBuffer);
writeFileSync(join(publicDir, "favicon-32.png"), png32);
writeFileSync(join(publicDir, "apple-touch-icon.png"), applePng);

console.log(
  [
    "Generated circular badge (navy disc + original mark):",
    `  disc r=${DISC_RADIUS}  mark scale=${MARK_SCALE}  bg=${BG}`,
    `  favicon.svg          ${faviconSvg.length} bytes`,
    `  texdio-logo.svg      (Header / Footer)`,
    `  favicon.ico          ${icoBuffer.length} bytes (PNG ${icoSizes.join("/")})`,
    `  favicon-32.png       ${png32.length} bytes`,
    `  apple-touch-icon.png ${applePng.length} bytes`,
  ].join("\n")
);
