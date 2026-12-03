import { useMemo, useState } from "react";
import { clarifyLetter } from "../api/client.js";
import { FALLBACK_REGIONS } from "../config/regions.js";
import { isImageFile } from "../utils/imageFile.js";

const NOTICE =
  "We don't store this letter. A photo is sent to Microsoft Azure to read the text. The text is sent to xAI's Grok to write the plain-language version. Cover your SIN, account numbers, and other personal details first.";

const DISCLAIMER =
  "This explains the letter. It isn't legal, medical, or financial advice. If it's important, confirm with the sender.";

const LANGUAGES = FALLBACK_REGIONS.filter(
  (region, index, all) =>
    all.findIndex((item) => item.locale === region.locale) === index
).map((region) => ({ locale: region.locale, label: region.lang }));

function isHeic(file) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return (
    ext === "heic" ||
    ext === "heif" ||
    file.type === "image/heic" ||
    file.type === "image/heif"
  );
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

function Quote({ children }) {
  if (!children) return null;
  return <q className="clarify-quote">{children}</q>;
}

function Card({ title, children }) {
  return (
    <section className="clarify-card">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function Result({ result }) {
  return (
    <div className="clarify-result">
      <p className="clarify-disclaimer">{DISCLAIMER}</p>
      <Card title="What this is">
        <p className="clarify-kicker">
          {[result.documentType, result.from].filter(Boolean).join(" · ") ||
            "Letter"}
        </p>
        {result.summary ? <p>{result.summary}</p> : null}
      </Card>
      {result.actions?.length > 0 && (
        <Card title="What to do">
          <ul>
            {result.actions.map((item) => (
              <li key={`${item.step}-${item.sourceQuote}`}>
                <p>{item.step}</p>
                <Quote>{item.sourceQuote}</Quote>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {result.deadlines?.length > 0 && (
        <Card title="Deadlines">
          <ul>
            {result.deadlines.map((item) => (
              <li key={`${item.date}-${item.sourceQuote}`}>
                <p>
                  <strong>{item.date}</strong>
                  {item.whatHappens ? ` — ${item.whatHappens}` : ""}
                </p>
                <Quote>{item.sourceQuote}</Quote>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {result.amounts?.length > 0 && (
        <Card title="Amounts">
          <ul>
            {result.amounts.map((item) => (
              <li key={`${item.amount}-${item.sourceQuote}`}>
                <p>
                  <strong>{item.amount}</strong>
                  {item.whatFor ? ` — ${item.whatFor}` : ""}
                </p>
                <Quote>{item.sourceQuote}</Quote>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {result.contacts?.length > 0 && (
        <Card title="Who to contact">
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
        </Card>
      )}
      {result.unclear?.length > 0 && (
        <Card title="Not sure">
          <ul>
            {result.unclear.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Card>
      )}
      {result.unconfirmed?.length > 0 && (
        <Card title="Couldn't confirm">
          <ul>
            {result.unconfirmed.map((item) => (
              <li key={`${item.kind}-${item.sourceQuote}`}>
                <p>Couldn't confirm this. Check the letter.</p>
                <Quote>{item.sourceQuote}</Quote>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export default function ClarifyLetter() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [language, setLanguage] = useState("en-CA");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const canSubmit = useMemo(() => {
    if (!accepted || loading) return false;
    return Boolean(file) || Boolean(text.trim());
  }, [accepted, file, loading, text]);

  function chooseFile(nextFile) {
    setResult(null);
    setError("");
    if (preview) URL.revokeObjectURL(preview);
    if (!nextFile) {
      setFile(null);
      setPreview("");
      return;
    }
    if (!isImageFile(nextFile)) {
      setFile(null);
      setPreview("");
      setError("Choose a JPEG, PNG, WebP, or HEIC photo.");
      return;
    }
    setFile(nextFile);
    setPreview(
      nextFile.type === "image/heic" || nextFile.type === "image/heif"
        ? ""
        : URL.createObjectURL(nextFile)
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const image = file ? await compressImage(file) : null;
      const next = await clarifyLetter({
        file: image,
        text: file ? undefined : text.trim(),
        language,
      });
      setResult(next);
    } catch (err) {
      setError(err.message || "We couldn't clarify that letter.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="clarify" onSubmit={handleSubmit}>
      <p className="clarify-notice">{NOTICE}</p>
      <label className="clarify-check">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => setAccepted(event.target.checked)}
        />
        <span>I have covered personal numbers, or this is a sample letter.</span>
      </label>

      <label className="clarify-field" htmlFor="clarify-photo">
        Photo of the letter
        <input
          id="clarify-photo"
          type="file"
          accept="image/*"
          onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
        />
      </label>
      {preview ? (
        <img className="clarify-preview" src={preview} alt="Selected letter" />
      ) : null}

      <label className="clarify-field" htmlFor="clarify-text">
        Or paste the letter
        <textarea
          id="clarify-text"
          className="text-editor__area"
          rows={6}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setResult(null);
          }}
          placeholder="Paste the letter if you don't have a photo."
        />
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

      <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
        {loading ? "Clarifying…" : "Clarify"}
      </button>
      {error ? (
        <p className="clarify-error" role="alert">
          {error}
        </p>
      ) : null}
      {result ? <Result result={result} /> : null}
    </form>
  );
}
