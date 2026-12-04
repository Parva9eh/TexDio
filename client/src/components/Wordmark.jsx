import { useEffect, useState } from "react";

export default function Wordmark() {
  const [pop, setPop] = useState(false);

  useEffect(() => {
    function onExplained() {
      setPop(true);
      window.setTimeout(() => setPop(false), 450);
    }
    window.addEventListener("texligent-explained", onExplained);
    return () => window.removeEventListener("texligent-explained", onExplained);
  }, []);

  return (
    <span className={pop ? "wordmark is-pop" : "wordmark"} aria-label="Texligent">
      <span aria-hidden="true">
        Texl
        <span className="wordmark__i">
          ı<span className="wordmark__dot" />
        </span>
        gent
      </span>
    </span>
  );
}
