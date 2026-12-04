import { useEffect, useState } from "react";

export default function SamplePreview() {
  const [shown, setShown] = useState(true);

  useEffect(() => {
    const hide = () => setShown(false);
    const show = () => setShown(true);
    window.addEventListener("texligent-explained", hide);
    window.addEventListener("texligent-reset", show);
    return () => {
      window.removeEventListener("texligent-explained", hide);
      window.removeEventListener("texligent-reset", show);
    };
  }, []);

  if (!shown) return null;

  return (
    <button
      type="button"
      className="sample-preview"
      onClick={() => window.dispatchEvent(new CustomEvent("texligent-try-example"))}
    >
      <span className="sample-preview__kicker">Try this sample</span>
      <span className="sample-preview__lede">A power bill. $86.40 is due March 15, 2026.</span>
      <q className="sample-preview__quote">Totall amount due: $86.40</q>
      <span className="sample-preview__key">
        <span className="sample-preview__date">March 15, 2026</span>
        <span className="sample-preview__note">Payment date written on the bill</span>
      </span>
    </button>
  );
}
