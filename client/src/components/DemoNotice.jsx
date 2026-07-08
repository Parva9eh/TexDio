function getDemoMessage(step, hasJob, limits) {
  if (step === 0) {
    if (limits?.urlUpload === false) {
      return "Use the sample image or file upload. The Image URL tab is visible but inactive in this demo.";
    }
    return "Try the sample image or upload a short photo. Usage is limited to protect free-tier quotas.";
  }

  if (!hasJob && limits?.maxTextChars) {
    return `Paste a short excerpt (up to ${limits.maxTextChars.toLocaleString()} characters).`;
  }

  const disabled = [];
  if (limits?.voicePreviewApi === false) disabled.push("live voice preview");
  if (limits?.wordPronunciation === false) disabled.push("word pronunciation");

  if (disabled.length > 0) {
    return `${disabled.join(" and ")} stay visible but inactive in this demo. Generate audio once when your text is ready.`;
  }

  return "Generate audio once when your text is ready. Some features are limited to protect free-tier quotas.";
}

export default function DemoNotice({ step, hasJob, limits }) {
  if (!limits) return null;

  return (
    <div className="demo-notice panel-enter" role="status">
      <div className="demo-notice__icon" aria-hidden="true">
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor">
          <path
            fillRule="evenodd"
            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
            clipRule="evenodd"
          />
        </svg>
      </div>
      <div className="demo-notice__content">
        <p className="demo-notice__eyebrow">Public demo</p>
        <p className="demo-notice__text">{getDemoMessage(step, hasJob, limits)}</p>
      </div>
    </div>
  );
}