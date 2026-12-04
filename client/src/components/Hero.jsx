import { useEffect, useId, useRef, useState } from "react";
import heroImage from "../assets/images/TexDio.jpg";

export default function Hero({ productMode = "texdio" }) {
  if (productMode === "texligent") {
    return <TexligentHero />;
  }

  return (
    <section className="hero" aria-label="TexDio overview">
      <img
        src={heroImage}
        alt=""
        className="hero__image"
        loading="eager"
        fetchpriority="high"
      />
      <div className="hero__overlay">
        <p className="hero__tagline">Turn images into text and audio</p>
        <p className="hero__desc">
          Upload a photo of printed text — get editable text and natural speech for accessibility, learning, and listening on the go.
        </p>
      </div>
    </section>
  );
}

function TexligentHero() {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState(null);
  const rootRef = useRef(null);
  const panelRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();

  function placePopup() {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const margin = 12;
    const width = Math.min(340, window.innerWidth - margin * 2);
    let left = rect.left + rect.width / 2 - width / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - margin - width));
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openBelow = spaceBelow >= 220 || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(160, (openBelow ? spaceBelow : spaceAbove) - 8);
    setPlace({
      top: openBelow ? rect.bottom + 8 : "auto",
      bottom: openBelow ? "auto" : window.innerHeight - rect.top + 8,
      left,
      width,
      maxHeight,
    });
  }

  function togglePopup() {
    if (open) {
      setOpen(false);
      return;
    }
    placePopup();
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event) {
      const target = event.target;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onMove() {
      placePopup();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  return (
    <section className="hero hero--calm" aria-label="Texligent overview">
      <h1 className="hero__tagline">Understand any text</h1>
      <p className="hero__desc">
        Any text in. Plain language out. Dates and amounts stay in the original words.
        <span className="format-pop" ref={rootRef}>
          <button
            type="button"
            className="format-pop__button"
            ref={buttonRef}
            aria-expanded={open}
            aria-controls={panelId}
            aria-label="Which formats work"
            onClick={togglePopup}
          >
            <InfoIcon />
          </button>
        </span>
      </p>
      {open && place && (
        <div
          className="format-pop__panel"
          id={panelId}
          ref={panelRef}
          role="dialog"
          aria-label="Which formats work"
          style={{
            top: place.top,
            bottom: place.bottom,
            left: place.left,
            width: place.width,
            maxHeight: place.maxHeight,
          }}
        >
          <div className="format-pop__head">
            <p>Which formats work</p>
            <button
              type="button"
              className="format-pop__close"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              ×
            </button>
          </div>
          <section>
            <h2>Working now</h2>
            <ul>
              <li>Photo: JPEG, PNG, WebP, GIF, or HEIC</li>
              <li>Pasted text</li>
            </ul>
          </section>
          <section>
            <h2>In development</h2>
            <ul>
              <li>Text file</li>
              <li>Link to an image</li>
              <li>PDF and Word</li>
            </ul>
          </section>
        </div>
      )}
    </section>
  );
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 11v5.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="8.1" r="1" fill="currentColor" />
    </svg>
  );
}
