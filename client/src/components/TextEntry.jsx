import { useState } from "react";
import { createJobFromText } from "../api/client.js";
import { trackEvent } from "../utils/analytics.js";
import MonacoTextEditor from "./MonacoTextEditor.jsx";

function countStats(text) {
  const trimmed = text.trim();
  return {
    chars: trimmed.length,
    words: trimmed ? trimmed.split(/\s+/).length : 0,
  };
}

export default function TextEntry({ demoLimits, onJobCreated, onError }) {
  const maxChars = demoLimits?.maxTextChars ?? null;
  const [pastedText, setPastedText] = useState("");
  const [loading, setLoading] = useState(false);
  const stats = countStats(pastedText);

  async function handlePasteSubmit(e) {
    e.preventDefault();
    if (!pastedText.trim()) {
      onError("Please paste or type some text to continue.");
      return;
    }

    if (maxChars && pastedText.trim().length > maxChars) {
      onError(
        `For this demo, text is limited to ${maxChars.toLocaleString()} characters. Try a shorter excerpt.`
      );
      return;
    }

    setLoading(true);
    onError(null);

    try {
      const job = await createJobFromText(pastedText.trim());
      trackEvent("text_entry_success");
      onJobCreated(job);
    } catch (err) {
      trackEvent("text_entry_error", { message: err.message });
      onError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="text-entry panel-enter">
      <form onSubmit={handlePasteSubmit}>
        <label htmlFor="pasted-text" className="sr-only">
          Paste or type your text
        </label>
        <MonacoTextEditor
          id="pasted-text"
          className="text-editor__area"
          value={pastedText}
          onChange={setPastedText}
          maxChars={maxChars ?? undefined}
          minHeight={220}
          ariaLabel="Paste or type your text"
          placeholder="Paste or type the text you want to translate and hear…"
        />
        <p className="text-stats" aria-live="polite">
          {stats.words} words · {stats.chars} characters
          {maxChars ? ` · ${maxChars.toLocaleString()} max` : ""}
        </p>
        <button
          type="submit"
          className="btn btn-primary text-entry__submit"
          disabled={loading || !pastedText.trim()}
        >
          {loading ? "Processing…" : "Continue"}
        </button>
      </form>
    </div>
  );
}