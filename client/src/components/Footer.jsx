import logo from "../assets/icons/texdio.svg";
import { VOICE_PREVIEW_SRC } from "../config/voicePreview.js";
import AudioPlayer from "./AudioPlayer.jsx";

export default function Footer({ onPrivacyClick }) {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__grid">
          <div className="footer__brand-block">
            <div className="footer__brand">
              <img src={logo} alt="" className="footer__logo" aria-hidden="true" />
              <span className="footer__title">TexDio</span>
            </div>
            <p className="footer__tagline">
              Turn images of printed text into editable text and natural speech —
              built for accessibility, learning, and listening on the go.
            </p>
            <p className="footer__note">
              Images are used only for text extraction and are not stored permanently.
            </p>
          </div>

          <div className="footer__sample">
            <p className="footer__sample-label">Try a voice sample</p>
            <p className="footer__sample-hint">English, female — no sign-up required</p>
            <AudioPlayer
              compact
              src={VOICE_PREVIEW_SRC}
              label="TexDio voice sample"
            />
          </div>
        </div>

        <div className="footer__bottom">
          <span className="footer__copy">© {year} TexDio</span>
          <nav className="footer__nav" aria-label="Footer links">
            {onPrivacyClick && (
              <button type="button" className="footer__nav-link" onClick={onPrivacyClick}>
                Privacy
              </button>
            )}
            <a
              className="footer__nav-link"
              href="https://github.com/YOUR-USERNAME/TexDio"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}