import { useMemo, useState } from "react";
import { clarifyLetter } from "../api/client.js";
import { FALLBACK_REGIONS } from "../config/regions.js";
import { isImageFile } from "../utils/imageFile.js";

const DISCLAIMER = "Not legal advice. If it's important, confirm with the sender.";

const LANGUAGES = FALLBACK_REGIONS.filter(
  (region, index, all) =>
    all.findIndex((item) => item.locale === region.locale) === index
).map((region) => ({ locale: region.locale, label: region.lang }));

const RTL_LANGUAGES = new Set(["ar", "fa", "he", "ur", "ps", "dv"]);

const STEPS = [
  { id: "add", label: "Add" },
  { id: "check", label: "Check" },
  { id: "understand", label: "Understand" },
];

function isHeic(file) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return (
    ext === "heic" ||
    ext === "heif" ||
    file.type === "image/heic" ||
    file.type === "image/heif"
  );
}

function isRtl(locale) {
  return RTL_LANGUAGES.has(locale.split("-")[0].toLowerCase());
}

async function compressImage(file) {
  if (isHeic(file)) return file;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", 0.82);
  });
  if (!blob) return file;
  return new File([blob], "letter.jpg", { type: "image/jpeg" });
}

function resultText(result) {
  const lines = [];
  if (result.summary) lines.push(result.summary);
  result.actions?.forEach((item, index) => {
    lines.push(`${index + 1}. ${item.step}`);
    if (item.sourceQuote) lines.push(`“${item.sourceQuote}”`);
  });
  result.deadlines?.forEach((item) => {
    lines.push([item.date, item.whatHappens].filter(Boolean).join(" — "));
    if (item.sourceQuote) lines.push(`“${item.sourceQuote}”`);
  });
  result.amounts?.forEach((item) => {
    lines.push([item.amount, item.whatFor].filter(Boolean).join(" — "));
    if (item.sourceQuote) lines.push(`“${item.sourceQuote}”`);
  });
  return lines.join("\n");
}

function Quote({ children }) {
  if (!children) return null;
  return <q className="clarify-quote">{children}</q>;
}

function Found({ children }) {
  if (!children) return null;
  return (
    <p className="clarify-found">
      <span className="clarify-found__mark" aria-hidden="true">
        ✓
      </span>
      <span>Found in the text</span>
      <Quote>{children}</Quote>
    </p>
  );
}

function Result({ result, onCopy, onStartOver, copied, rtl }) {
  const hasKeyFacts =
    (result.deadlines?.length ?? 0) > 0 || (result.amounts?.length ?? 0) > 0;

  return (
    <div className="clarify-result" dir={rtl ? "rtl" : "ltr"}>
      <section className="clarify-card">
        <h3>What this is</h3>
        <div className="clarify-what">
          {result.documentType ? (
            <span className="clarify-chip">{result.documentType}</span>
          ) : null}
          <p>{result.summary || result.from || "Text"}</p>
        </div>
        {result.from ? <p className="clarify-from">From {result.from}</p> : null}
      </section>

      {result.actions?.length > 0 && (
        <section className="clarify-card">
          <h3>What to do</h3>
          <ol className="clarify-steps-list">
            {result.actions.map((item) => (
              <li key={`${item.step}-${item.sourceQuote}`}>
                <p>{item.step}</p>
                <Quote>{item.sourceQuote}</Quote>
              </li>
            ))}
          </ol>
        </section>
      )}

      {hasKeyFacts && (
        <section className="clarify-key">
          <h3>Deadlines and amounts</h3>
          {result.deadlines?.length > 0 && (
            <ul>
              {result.deadlines.map((item) => (
                <li key={`${item.date}-${item.sourceQuote}`}>
                  <p>
                    <strong>{item.date}</strong>
                    {item.whatHappens ? ` — ${item.whatHappens}` : ""}
                  </p>
                  <Found>{item.sourceQuote}</Found>
                </li>
              ))}
            </ul>
          )}
          {result.amounts?.length > 0 && (
            <ul>
              {result.amounts.map((item) => (
                <li key={`${item.amount}-${item.sourceQuote}`}>
                  <p>
                    <strong>{item.amount}</strong>
                    {item.whatFor ? ` — ${item.whatFor}` : ""}
                  </p>
                  <Found>{item.sourceQuote}</Found>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {result.contacts?.length > 0 && (
        <section className="clarify-card">
          <h3>Who to contact</h3>
          <ul>
            {result.contacts.map((item) => (
              <li key={`${item.name}-${item.how}-${item.sourceQuote}`}>
                <p>
                  <strong>{item.name}</strong>
                  {item.how ? ` — ${item.how}` : ""}
                </p>
                <Quote>{item.sourceQuote}</Quote>
              </li>
            ))}
          </ul>
        </section>
      )}

      {result.unclear?.length > 0 && (
        <section className="clarify-card">
          <h3>Not sure</h3>
          <ul>
            {result.unclear.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {result.unconfirmed?.length > 0 && (
        <section className="clarify-card">
          <h3>Couldn't confirm</h3>
          <ul>
            {result.unconfirmed.map((item) => (
              <li key={`${item.kind}-${item.sourceQuote}`}>
                <p>Couldn't confirm this. Check the original.</p>
                <Quote>{item.sourceQuote}</Quote>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="clarify-actions">
        <button type="button" className="clarify-action" onClick={onCopy}>
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="clarify-action" onClick={onStartOver}>
          Start over
        </button>
      </div>
      <p className="clarify-disclaimer">{DISCLAIMER}</p>
    </div>
  );
}

export default function ClarifyLetter() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [showPaste, setShowPaste] = useState(false);
  const [language, setLanguage] = useState("en-CA");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [step, setStep] = useState("add");
  const [copied, setCopied] = useState(false);

  const hasLetter = useMemo(
    () => Boolean(file) || Boolean(text.trim()),
    [file, text]
  );

  function chooseFile(nextFile) {
    setResult(null);
    setError("");
    setCopied(false);
    if (preview) URL.revokeObjectURL(preview);
    if (!nextFile) {
      setFile(null);
      setPreview("");
      return;
    }
    if (!isImageFile(nextFile)) {
      setFile(null);
      setPreview("");
      setError("That format is in development. Paste the text for now.");
      return;
    }
    setFile(nextFile);
    setPreview(
      nextFile.type === "image/heic" || nextFile.type === "image/heif"
        ? ""
        : URL.createObjectURL(nextFile)
    );
  }

  function goToCheck() {
    if (!hasLetter) {
      setError("Upload a file or paste the text first.");
      return;
    }
    setError("");
    setStep("check");
  }

  function startOver() {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview("");
    setText("");
    setShowPaste(false);
    setResult(null);
    setError("");
    setCopied(false);
    setStep("add");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    if (!accepted) {
      setError("Tick the box above first.");
      return;
    }
    if (!hasLetter) {
      setError("Upload a file or paste the text first.");
      setStep("add");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    setCopied(false);
    try {
      const image = file ? await compressImage(file) : null;
      const next = await clarifyLetter({
        file: image,
        text: file ? undefined : text.trim(),
        language,
      });
      setResult(next);
      setStep("understand");
    } catch (err) {
      setError(err.message || "We couldn't clarify that text.");
    } finally {
      setLoading(false);
    }
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(resultText(result));
      setCopied(true);
    } catch {
      setError("Couldn't copy. Select the text instead.");
    }
  }

  return (
    <form className="clarify" onSubmit={handleSubmit}>
      <ol className="clarify-progress" aria-label="Steps">
        {STEPS.map((item, index) => {
          const locked = item.id === "understand" && !result;
          const current = step === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                className={current ? "is-current" : undefined}
                aria-current={current ? "step" : undefined}
                disabled={locked}
                onClick={() => {
                  if (item.id === "check" && !hasLetter) {
                    setError("Upload a file or paste the text first.");
                    return;
                  }
                  setError("");
                  setStep(item.id);
                }}
              >
                <span>{index + 1}</span>
                {item.label}
              </button>
            </li>
          );
        })}
      </ol>

      {step === "add" && (
        <div className="clarify-panel">
          <label className="clarify-photo">
            <input
              type="file"
              onChange={(event) => {
                chooseFile(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
            <UploadIcon />
            Upload a file
          </label>
          {file ? (
            <p className="clarify-file">{file.name}</p>
          ) : null}
          {preview ? (
            <img className="clarify-preview" src={preview} alt="Selected text" />
          ) : null}

          <button
            type="button"
            className="clarify-option"
            aria-expanded={showPaste}
            onClick={() => setShowPaste((open) => !open)}
          >
            <PasteIcon />
            Paste text
          </button>
          {showPaste && (
            <label className="clarify-field" htmlFor="clarify-text">
              Text
              <textarea
                id="clarify-text"
                rows={6}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setResult(null);
                  setError("");
                }}
                placeholder="Paste the text if you don't have a file."
              />
            </label>
          )}
          {file && text.trim() ? (
            <p className="clarify-hint">The file will be used. The pasted text stays here if you remove the file.</p>
          ) : null}
          {error ? (
            <p className="clarify-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="button" className="clarify-next clarify-next--quiet" onClick={goToCheck}>
            Continue
          </button>
        </div>
      )}

      {step === "check" && (
        <div className="clarify-panel">
          <ul className="clarify-trust">
            <li>
              <ShieldIcon />
              Not saved
            </li>
            <li>
              <ScanIcon />
              Photo read by Microsoft Azure
            </li>
            <li>
              <ExplainIcon />
              Text explained by xAI Grok
            </li>
          </ul>
          <p className="clarify-cover">Cover your SIN and account numbers first.</p>
          <label className="clarify-check">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => {
                setAccepted(event.target.checked);
                if (event.target.checked) setError("");
              }}
            />
            <span>I have covered personal numbers, or this is a sample.</span>
          </label>
          <label className="clarify-field" htmlFor="clarify-language">
            Plain language
            <select
              id="clarify-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              {LANGUAGES.map((item) => (
                <option key={item.locale} value={item.locale}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          {error ? (
            <p className="clarify-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="clarify-next" disabled={loading}>
            {loading ? "Clarifying…" : "Clarify"}
          </button>
        </div>
      )}

      {step === "understand" && result && (
        <Result
          result={result}
          rtl={isRtl(language)}
          copied={copied}
          onCopy={copyResult}
          onStartOver={startOver}
        />
      )}
    </form>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4.5v9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8.2 8.2 12 4.4l3.8 3.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 14.5v3.2A1.8 1.8 0 0 0 6.8 19.5h10.4a1.8 1.8 0 0 0 1.8-1.8v-3.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PasteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M8 6.5h6.2A1.8 1.8 0 0 1 16 8.3V19a1.8 1.8 0 0 1-1.8 1.8H8A1.8 1.8 0 0 1 6.2 19V8.3A1.8 1.8 0 0 1 8 6.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path d="M9 6.2V5.2A1.2 1.2 0 0 1 10.2 4h3.6A1.2 1.2 0 0 1 15 5.2v1" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5 19 6.2v6.1c0 4-2.8 6.7-7 8.2-4.2-1.5-7-4.2-7-8.2V6.2L12 3.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 8V5.8A.8.8 0 0 1 5.8 5H8M16 5h2.2a.8.8 0 0 1 .8.8V8M19 16v2.2a.8.8 0 0 1-.8.8H16M8 19H5.8a.8.8 0 0 1-.8-.8V16M6.5 12h11" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function ExplainIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 6.5h14v8.2H9.2L5 18.2V6.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
