export default function PrivacyModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      onClick={onClose}
    >
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal__header">
          <h2 id="privacy-modal-title">How we handle your data</h2>
          <button
            type="button"
            className="modal__close"
            onClick={onClose}
            aria-label="Close privacy information"
          >
            ×
          </button>
        </header>
        <div className="modal__body">
          <p>
            TexDio is built for accessibility and learning. We keep data handling
            minimal and transparent.
          </p>
          <ul>
            <li>
              <strong>Images</strong> — Uploaded photos are used only to run OCR via
              Microsoft Azure Computer Vision. They are stored briefly on the server
              during your session and are not kept permanently.
            </li>
            <li>
              <strong>Text</strong> — Extracted and edited text lives in server memory
              for your session. It is cleared when the server restarts or your session
              expires.
            </li>
            <li>
              <strong>Translation &amp; speech</strong> — Text is sent to Azure
              Translator and Azure Speech for the features you request. We do not
              train models on your content.
            </li>
            <li>
              <strong>Share links</strong> — Optional links expire after 24 hours and
              expose only text and audio status — never the original image.
            </li>
            <li>
              <strong>Analytics</strong> — Anonymous usage events (e.g. upload
              success) are stored in your browser session only — no cookies, no
              third-party trackers.
            </li>
          </ul>
          <p>
            Questions? Open an issue on{" "}
            <a
              href="https://github.com/YOUR-USERNAME/TexDio"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}