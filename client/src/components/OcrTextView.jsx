import { useMemo } from "react";

const LOW_CONFIDENCE = 0.85;

/**
 * Linear highlighter: walk OCR words in order and match against the text
 * without building a giant alternation regex (ReDoS / perf risk).
 */
function buildSegments(text, ocrWords) {
  if (!ocrWords.length || !text) {
    return [{ text, lowConfidence: false, word: null }];
  }

  const segments = [];
  let cursor = 0;
  const lowerText = text.toLowerCase();

  for (const ocrWord of ocrWords) {
    const word = ocrWord.text ?? "";
    if (!word) continue;

    const lowerWord = word.toLowerCase();
    const idx = lowerText.indexOf(lowerWord, cursor);
    if (idx === -1) continue;

    if (idx > cursor) {
      segments.push({
        text: text.slice(cursor, idx),
        lowConfidence: false,
        word: null,
      });
    }

    segments.push({
      text: text.slice(idx, idx + word.length),
      lowConfidence: (ocrWord.confidence ?? 1) < LOW_CONFIDENCE,
      word,
    });
    cursor = idx + word.length;
  }

  if (cursor < text.length) {
    segments.push({
      text: text.slice(cursor),
      lowConfidence: false,
      word: null,
    });
  }

  return segments.length
    ? segments
    : [{ text, lowConfidence: false, word: null }];
}

export default function OcrTextView({
  text,
  ocrWords = [],
  onWordClick,
  wordPronunciationInactive = false,
  pronouncingWord,
}) {
  const segments = useMemo(
    () => buildSegments(text, ocrWords),
    [text, ocrWords]
  );

  return (
    <div className="ocr-text-view" aria-label="Extracted text with OCR confidence">
      {segments.map((segment, index) => {
        if (!segment.word || !onWordClick) {
          return (
            <span
              key={`${index}-${segment.text.slice(0, 12)}`}
              className={segment.lowConfidence ? "ocr-word--low" : undefined}
            >
              {segment.text}
            </span>
          );
        }

        const isActive = pronouncingWord === segment.word;

        return (
          <button
            key={`${index}-${segment.word}`}
            type="button"
            className={`ocr-word${segment.lowConfidence ? " ocr-word--low" : ""}${isActive ? " ocr-word--active" : ""}${wordPronunciationInactive ? " ocr-word--inactive" : ""}`}
            onClick={
              wordPronunciationInactive
                ? undefined
                : () => onWordClick(segment.word)
            }
            disabled={wordPronunciationInactive}
            title={
              wordPronunciationInactive
                ? "Word pronunciation is inactive in the public demo"
                : "Tap to hear pronunciation"
            }
          >
            {segment.text}
          </button>
        );
      })}
    </div>
  );
}
