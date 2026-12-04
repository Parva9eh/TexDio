import logo from "../assets/icons/texdio-logo.svg";
import { useTheme } from "../utils/theme.jsx";
import Wordmark from "./Wordmark.jsx";

export default function Header({ onPrivacyClick, productMode = "texdio", onToggleProduct }) {
  const { theme, toggleTheme } = useTheme();
  const texligent = productMode === "texligent";

  return (
    <header className={texligent ? "header header--calm" : "header"}>
      <div className="header__inner">
        <div className="header__brand">
          {texligent ? (
            <Wordmark />
          ) : (
            <>
              <img src={logo} alt="" className="header__logo" aria-hidden="true" />
              <span className="header__title">TexDio</span>
            </>
          )}
        </div>
        <div className="header__actions">
          {!texligent && (
          <button
            type="button"
            className="header__theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
          )}
          {onToggleProduct && (
            <button
              type="button"
              className="header__link"
              onClick={onToggleProduct}
            >
              {productMode === "texligent" ? "TexDio" : "Texligent"}
            </button>
          )}
          {onPrivacyClick && !texligent && (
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