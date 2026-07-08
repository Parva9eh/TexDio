function getDemoMessage(step, hasJob, limits) {
  if (step === 0) {
    if (limits?.urlUpload === false) {
      return "Public demo — use the sample image to try TexDio. URL uploads are disabled to protect free-tier quotas.";
    }
    return "Public demo — try the sample image or upload a short photo. Usage is limited to protect free-tier quotas.";
  }

  if (!hasJob && limits?.maxTextChars) {
    return `Public demo — paste a short excerpt (up to ${limits.maxTextChars.toLocaleString()} characters).`;
  }

  const disabled = [];
  if (limits?.voicePreviewApi === false) disabled.push("live voice preview");
  if (limits?.wordPronunciation === false) disabled.push("word pronunciation");

  if (disabled.length > 0) {
    return `Public demo — ${disabled.join(" and ")} are limited. Generate audio once when your text is ready.`;
  }

  return "Public demo — generate audio once when your text is ready. Some features are limited to protect free-tier quotas.";
}

export default function DemoNotice({ step, hasJob, limits }) {
  if (!limits) return null;

  return (
    <div className="demo-notice" role="status">
      <span className="demo-notice__label">Demo</span>
      <p className="demo-notice__text">{getDemoMessage(step, hasJob, limits)}</p>
    </div>
  );
}