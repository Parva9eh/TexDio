export default function LanguageVoiceBar({
  languages,
  voices,
  language,
  voice,
  loading,
  voicePreviewApiEnabled,
  onLanguageChange,
  onVoiceChange,
  onPreviewVoice,
}) {
  return (
    <div className="form-row">
      <div className="form-group">
        <label htmlFor="language-select">Output language</label>
        <select
          id="language-select"
          value={language}
          onChange={onLanguageChange}
          disabled={loading}
        >
          {languages.map((r) => (
            <option key={r.locale} value={r.locale}>
              {r.lang}
            </option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label htmlFor="voice-select">Voice</label>
        <div className="voice-row">
          <select
            id="voice-select"
            value={voice}
            onChange={onVoiceChange}
            disabled={loading || voices.length === 0}
          >
            {voices.map((r) => (
              <option key={r.voice} value={r.voice}>
                {r.gender}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-secondary btn--compact"
            onClick={onPreviewVoice}
            disabled={loading || !voice || !voicePreviewApiEnabled}
            title={
              !voicePreviewApiEnabled
                ? "Live voice preview is inactive in the public demo"
                : undefined
            }
          >
            Preview voice
          </button>
        </div>
      </div>
    </div>
  );
}
