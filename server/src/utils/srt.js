function formatSrtTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function textToSrt(text, wordsPerSecond = 2.5) {
  const chunks = text
    .split(/(?<=[.!?])\s+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  if (!chunks.length) {
    return "1\n00:00:00,000 --> 00:00:02,000\n\n";
  }

  let cursor = 0;
  return chunks
    .map((chunk, index) => {
      const duration = Math.max(2, chunk.split(/\s+/).length / wordsPerSecond);
      const start = formatSrtTime(cursor);
      cursor += duration;
      const end = formatSrtTime(cursor);
      return `${index + 1}\n${start} --> ${end}\n${chunk}\n`;
    })
    .join("\n");
}