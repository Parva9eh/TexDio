import { useState } from "react";
import { createJobFromText } from "../api/client.js";

export default function TextEntry({ onJobCreated, onError }) {
  const [pastedText, setPastedText] = useState("");
  const [loading, setLoading] = useState(false);

  async function handlePasteSubmit(e) {
    e.preventDefault();
    if (!pastedText.trim()) {
      onError("Please paste or type some text to continue.");
      return;
    }

    setLoading(true);
    onError(null);

    try {
      const job = await createJobFromText(pastedText.trim());
      onJobCreated(job);
    } catch (err) {
      onError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="text-entry panel-enter">
      <form onSubmit={handlePasteSubmit}>
        <label htmlFor="pasted-text" className="text-entry__label">
          Your text
        </label>
        <textarea
          id="pasted-text"
          className="text-editor__area"
          value={pastedText}
          onChange={(e) => setPastedText(e.target.value)}
          placeholder="Paste or type the text you want to translate and hear…"
          rows={8}
        />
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