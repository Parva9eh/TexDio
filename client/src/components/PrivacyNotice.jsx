export default function PrivacyNotice({ onLearnMore }) {
  return (
    <aside className="privacy-notice" aria-label="Privacy information">
      <p>
        <strong>Your privacy matters.</strong> Images are used only to extract
        text and are removed after processing. We do not store your photos
        permanently.{" "}
        {onLearnMore && (
          <button type="button" className="privacy-notice__link" onClick={onLearnMore}>
            Learn more
          </button>
        )}
      </p>
    </aside>
  );
}