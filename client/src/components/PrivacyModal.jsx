import { useEffect, useRef } from "react";

export default function PrivacyModal({ open, onClose }) {
  const closeRef = useRef(null);
  const previouslyFocused = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    previouslyFocused.current = document.activeElement;
    // Focus close control when opened
    const t = requestAnimationFrame(() => closeRef.current?.focus());

    function onKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !closeRef.current) return;

      // Minimal focus trap: keep tab cycle inside the dialog
      const root = closeRef.current.closest(".modal");
      if (!root) return;
      const focusable = root.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(t);
      document.removeEventListener("keydown", onKeyDown);
      if (
        previouslyFocused.current &&
        typeof previouslyFocused.current.focus === "function"
      ) {
        previouslyFocused.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal__header">
          <h2 id="privacy-modal-title">How we handle your data</h2>
          <button
            ref={closeRef}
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
              <strong>Text</strong> — Extracted and edited text is stored for your
              job on the server (restored after restarts until the job expires).
            </li>
            <li>
              <strong>Translation &amp; speech</strong> — Text is sent to Azure
              Translator and Azure Speech for the features you request. We do not
              train models on your content.
            </li>
            <li>
              <strong>Share links</strong> — Optional links expire after 24 hours and
              can include shared text and audio — never the original image or owner
              credentials.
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
              href="https://github.com/Parva9eh/TexDio"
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
