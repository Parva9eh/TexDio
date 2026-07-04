export default function ResumeBanner({ onResume, onDismiss }) {
  return (
    <div className="resume-banner" role="status">
      <p>
        <strong>Welcome back!</strong> Continue where you left off?
      </p>
      <div className="resume-banner__actions">
        <button type="button" className="btn btn-primary btn--compact" onClick={onResume}>
          Resume
        </button>
        <button type="button" className="btn btn-secondary btn--compact" onClick={onDismiss}>
          Start fresh
        </button>
      </div>
    </div>
  );
}