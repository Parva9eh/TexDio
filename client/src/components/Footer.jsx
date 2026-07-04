export default function Footer({ onPrivacyClick }) {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer__inner">
        <p className="footer__mission">
          TexDio helps people with communication and learning challenges by
          turning text-based images into editable text and downloadable audio.
        </p>
        <p className="footer__privacy">
          Images are processed to extract text and are not stored permanently.
        </p>
        <div className="footer__meta">
          <span>© {year} TexDio</span>
          {onPrivacyClick && (
            <button type="button" className="footer__link" onClick={onPrivacyClick}>
              Privacy
            </button>
          )}
          <a
            href="https://github.com/YOUR-USERNAME/TexDio"
            target="_blank"
            rel="noopener noreferrer"
          >
            View on GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}