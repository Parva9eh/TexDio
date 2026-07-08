import { useMemo } from "react";

const LOW_CONFIDENCE = 0.85;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default function OcrTextView({
  text,
  ocrWords = [],
  onWordClick,
  wordPronunciationInactive = false,
  pronouncingWord,
}) {
  const segments = useMemo(() => {
    if (!ocrWords.length || !text) {
      return [{ text, lowConfidence: false, word: null }];
    }

    const pattern = ocrWords
      .map((w) => escapeRegex(w.text))
      .filter(Boolean)
      .join("|");

    if (!pattern) {
      return [{ text, lowConfidence: false, word: null }];
    }

    const regex = new RegExp(`(${pattern})`, "g");
    const parts = text.split(regex).filter((part) => part.length > 0);

    return parts.map((part) => {
      const match = ocrWords.find(
        (w) => w.text.toLowerCase() === part.toLowerCase()
      );
      return {
        text: part,
        lowConfidence: match ? match.confidence < LOW_CONFIDENCE : false,
        word: match?.text ?? null,
      };
    });
  }, [text, ocrWords]);

  return (
    <div className="ocr-text-view" aria-label="Extracted text with OCR confidence">
      {segments.map((segment, index) => {
        if (!segment.word || !onWordClick) {
          return (
            <span
              key={`${segment.text}-${index}`}
              className={segment.lowConfidence ? "ocr-word--low" : undefined}
            >
              {segment.text}
            </span>
          );
        }

        const isActive = pronouncingWord === segment.word;

        return (
          <button
            key={`${segment.text}-${index}`}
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