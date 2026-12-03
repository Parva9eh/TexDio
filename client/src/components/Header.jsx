import logo from "../assets/icons/texdio-logo.svg";
import { useTheme } from "../utils/theme.jsx";

export default function Header({ onPrivacyClick, productMode = "texdio", onToggleProduct }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="header">
      <div className="header__inner">
        <div className="header__brand">
          <img src={logo} alt="" className="header__logo" aria-hidden="true" />
          <span className="header__title">
            {productMode === "texligent" ? "Texligent" : "TexDio"}
          </span>
        </div>
        <div className="header__actions">
          <button
            type="button"
            className="header__theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
          {onToggleProduct && (
            <button
              type="button"
              className="header__link"
              onClick={onToggleProduct}
            >
              {productMode === "texligent" ? "TexDio" : "Texligent"}
            </button>
          )}
          {onPrivacyClick && (
            <button
              type="button"
              className="header__link"
              onClick={onPrivacyClick}
            >
              Privacy
            </button>
          )}
        </div>
      </div>
    </header>
  );
}