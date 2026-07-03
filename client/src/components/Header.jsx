import logo from "../assets/icons/texdio.svg";

export default function Header() {
  return (
    <header className="header">
      <div className="header__inner">
        <div className="header__brand">
          <img src={logo} alt="" className="header__logo" aria-hidden="true" />
          <span className="header__title">TexDio</span>
        </div>
      </div>
    </header>
  );
}