import OcrTextView from "../OcrTextView.jsx";
import CheckmarkBurst from "../CheckmarkBurst.jsx";
import MonacoTextEditor from "../MonacoTextEditor.jsx";

export default function TextWorkspace({
  imageSrc,
  editableText,
  stats,
  maxTextChars,
  showConfidence,
  ocrWords,
  textDirty,
  loading,
  copyLabel,
  showCopyCheck,
  wordPronunciationEnabled,
  pronouncingWord,
  onTextChange,
  onToggleConfidence,
  onCopy,
  onApplyText,
  onWordClick,
}) {
  return (
    <div className={`text-workspace${imageSrc ? " text-workspace--split" : ""}`}>
      {imageSrc && (
        <div className="text-workspace__column text-workspace__image">
          <div className="text-workspace__column-header">
            <p className="text-workspace__column-label">Source image</p>
          </div>
          <div className="text-workspace__column-body text-workspace__image-frame">
            <img src={imageSrc} alt="Uploaded source for OCR" />
          </div>
        </div>
      )}

      <div className="text-workspace__column text-workspace__text">
        <div className="text-workspace__column-header">
          <p className="text-workspace__column-label">Extracted text</p>
          <div className="text-editor__actions">
            {ocrWords?.length > 0 && (
              <button
                type="button"
                className={`btn btn-secondary btn--compact${showConfidence ? " active" : ""}`}
                onClick={onToggleConfidence}
              >
                {showConfidence ? "Hide confidence" : "Show confidence"}
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn--compact"
              onClick={onCopy}
              disabled={!editableText}
            >
              {copyLabel}
              <CheckmarkBurst show={showCopyCheck} />
            </button>
            {textDirty && (
              <button
                type="button"
                className="btn btn-primary btn--compact"
                onClick={onApplyText}
                disabled={loading}
              >
                Save edits
              </button>
            )}
          </div>
        </div>

        <div className="text-workspace__column-body text-workspace__text-body">
          {showConfidence && ocrWords?.length > 0 ? (
            <div className="ocr-confidence-panel ocr-confidence-panel--fill">
              <OcrTextView
                text={editableText}
                ocrWords={ocrWords}
                onWordClick={onWordClick}
                wordPronunciationInactive={!wordPronunciationEnabled}
                pronouncingWord={pronouncingWord}
              />
              <p className="ocr-confidence-panel__hint">
                Underlined words may need review.
                {wordPronunciationEnabled
                  ? " Tap a word to hear it."
                  : " Word tap is inactive in this demo."}
              </p>
            </div>
          ) : (
            <MonacoTextEditor
              id="extracted-text"
              className="text-editor__area text-editor__area--fill"
              value={editableText}
              onChange={onTextChange}
              maxChars={maxTextChars ?? undefined}
              fill
              ariaLabel="Editable extracted text"
            />
          )}
        </div>

        <p className="text-stats" aria-live="polite">
          {stats.words} words · {stats.chars} characters
          {maxTextChars ? ` · ${maxTextChars.toLocaleString()} max` : ""}
        </p>
        <p className="text-editor__hint">
          Fix OCR mistakes, then save edits. Listen before generating a file.
          <span className="text-editor__shortcut">
            {" "}
            <kbd>Ctrl</kbd>+<kbd>Enter</kbd> to generate.
          </span>
        </p>
      </div>
    </div>
  );
}
