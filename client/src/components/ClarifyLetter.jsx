import { useEffect, useMemo, useRef, useState } from "react";
import { clarifyLetter, clarifySpeak } from "../api/client.js";
import { FALLBACK_REGIONS } from "../config/regions.js";
import { CLARIFY_PHOTO_ACCEPT, isClarifyPhoto } from "../utils/imageFile.js";

const DISCLAIMER = "Not legal advice. If it's important, confirm with the sender.";
const CHECK_MESSAGE =
  "Tick the box that says “I have covered personal info, or this is a sample.”";
const CLARIFY_WAIT_MS = 100_000;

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

  try {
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

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((next) => {
        if (next) resolve(next);
        else reject(new Error("empty image"));
      }, "image/jpeg", 0.82);
    });
    return new File([blob], "letter.jpg", { type: "image/jpeg" });
  } catch (err) {
    console.error("Could not prepare the photo", err);
    throw new Error("That photo couldn't be prepared. Try another photo, or paste the text.");
  }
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

const SAMPLE_RESULT = {
  documentType: "utility bill",
  from: "Northshore Power",
  summary: "This is a sample power bill. It says $86.40 is due on March 15, 2026.",
  actions: [
    {
      step: "The text says this amount is due.",
      sourceQuote: "Totall amount due: $86.40",
    },
  ],
  deadlines: [
    {
      date: "March 15, 2026",
      whatHappens: "Payment date written on the bill",
      sourceQuote: "Pay by March 15, 2026",
    },
  ],
  amounts: [
    {
      amount: "$86.40",
      whatFor: "Total on the bill",
      sourceQuote: "Totall amount due: $86.40",
    },
  ],
  contacts: [],
  unclear: ["The bill spells total as Totall."],
  unconfirmed: [],
};

const STAGE_LABEL = {
  reading: "Reading the photo…",
  writing: "Writing it in plain language…",
};

function markExplained() {
  window.dispatchEvent(new CustomEvent("texligent-explained"));
}

function normalizeSpeech(value) {
  return String(value)
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function contained(spoken, value) {
  const candidate = normalizeSpeech(value);
  if (!candidate) return true;
  return normalizeSpeech(spoken).includes(candidate);
}

function speechWords(value) {
  return normalizeSpeech(value)
    .replace(/[^\p{L}\p{N}\s$]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 3);
}

function digitRuns(value) {
  return normalizeSpeech(value).match(/\d+/g) ?? [];
}

function alreadySaid(spoken, value) {
  if (contained(spoken, value)) return true;
  const runs = digitRuns(value);
  if (runs.some((run) => !digitRuns(spoken).includes(run))) return false;
  const words = speechWords(value);
  if (words.length < 2) return runs.length > 0;
  const said = new Set(speechWords(spoken));
  const known = words.filter((word) => said.has(word)).length;
  return known / words.length >= 0.5;
}

function sentence(line) {
  const text = String(line || "").trim();
  if (!text) return "";
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

function speechScript(result, sample, language) {
  const english = language.toLowerCase().startsWith("en");
  const lines = [];
  const spoken = () => lines.join(" ");
  const coveredLater = (part) => {
    const candidate = normalizeSpeech(part);
    return result.unclear?.some((note) => {
      const later = normalizeSpeech(note || "");
      return later.length > candidate.length && later.includes(candidate);
    });
  };
  const say = (line) => {
    const next = line?.trim();
    if (!next || alreadySaid(spoken(), next) || coveredLater(next)) return;
    lines.push(sentence(next));
  };
  const sayPair = (gloss, fact) => {
    const glossFresh = gloss && !alreadySaid(spoken(), gloss) && !coveredLater(gloss);
    const factFresh = fact && !alreadySaid(spoken(), fact) && !coveredLater(fact);
    if (glossFresh && factFresh) {
      const lead = sentence(gloss).replace(/[.!?…]$/, "");
      lines.push(sentence(`${lead}, ${fact}`));
    }
    else if (glossFresh) say(gloss);
    else if (factFresh) say(fact);
  };

  const summary = result.summary?.trim() || "";
  if (sample && english && !/\bsample\b/i.test(summary)) {
    say("This is a sample, not your text.");
  }
  say(summary);
  result.actions?.forEach((item) => say(item.step));
  result.deadlines?.forEach((item) => sayPair(item.whatHappens, item.date));
  result.amounts?.forEach((item) => sayPair(item.whatFor, item.amount));
  result.contacts?.forEach((item) => sayPair(item.name, item.how));
  result.unclear?.forEach((item) => {
    const next = item?.trim();
    if (next && !contained(spoken(), next)) lines.push(sentence(next));
  });
  return lines.join(" ");
}

function SourceQuote({ children, lit, confirmed = true }) {
  if (!children) return null;
  const className = [
    "clarify-quote",
    confirmed ? "" : "clarify-quote--open",
    lit ? "is-lit" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <q className={className} dir="auto">
      {children}
    </q>
  );
}

function MarginPair({ quote, note, lit, confirmed = true, onToggle }) {
  const className = [
    "clarify-pair",
    confirmed ? "" : "clarify-pair--open",
    lit ? "is-lit" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const inner = (
    <>
      <span className="clarify-pair__source">
        <SourceQuote lit={lit} confirmed={confirmed}>
          {quote}
        </SourceQuote>
      </span>
      <span className="clarify-pair__bridge" aria-hidden="true" />
      <span className="clarify-pair__note">{note}</span>
    </>
  );
  if (!onToggle) return <div className={className}>{inner}</div>;
  return (
    <button type="button" className={className} aria-pressed={Boolean(lit)} onClick={onToggle}>
      {inner}
    </button>
  );
}

function Result({
  result,
  onCopy,
  onStartOver,
  copied,
  rtl,
  sample,
  language,
  headingRef,
}) {
  const [lit, setLit] = useState("");
  const [listenState, setListenState] = useState("idle");
  const [speechNote, setSpeechNote] = useState("");
  const audioRef = useRef(null);
  const audioUrlRef = useRef("");
  const listenTokenRef = useRef(0);
  const hasKeyFacts =
    (result.deadlines?.length ?? 0) > 0 || (result.amounts?.length ?? 0) > 0;

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    const onEnded = () => setListenState("idle");
    audio.addEventListener("ended", onEnded);
    return () => {
      listenTokenRef.current += 1;
      audio.pause();
      audio.removeEventListener("ended", onEnded);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  function toggleLit(quote) {
    if (!quote) return;
    setLit((current) => (current === quote ? "" : quote));
  }

  async function toggleSpeak() {
    const audio = audioRef.current;
    if (!audio) return;
    if (listenState === "playing" || listenState === "loading") {
      listenTokenRef.current += 1;
      audio.pause();
      setListenState("idle");
      return;
    }

    const token = listenTokenRef.current + 1;
    listenTokenRef.current = token;
    setSpeechNote("");

    if (!audioUrlRef.current) {
      setListenState("loading");
      try {
        const blob = await clarifySpeak({
          text: speechScript(result, sample, language),
          language,
        });
        if (token !== listenTokenRef.current) return;
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        audio.src = url;
      } catch (err) {
        if (token !== listenTokenRef.current) return;
        setListenState("idle");
        setSpeechNote(err.message || "Read aloud isn't available right now.");
        return;
      }
    }

    try {
      await audio.play();
      if (token !== listenTokenRef.current) {
        audio.pause();
        return;
      }
      setListenState("playing");
    } catch {
      if (token !== listenTokenRef.current) return;
      setListenState("idle");
      setSpeechNote("Tap Listen again to start the voice.");
    }
  }

  return (
    <div
      className={rtl ? "clarify-result is-rtl" : "clarify-result"}
      lang={language}
      dir={rtl ? "rtl" : "ltr"}
    >
      {sample ? (
        <p className="clarify-sample" lang="en">
          This is a sample, not your text.
        </p>
      ) : null}
      <section className="clarify-card">
        <h3 lang="en" tabIndex={-1} ref={headingRef}>
          What this is
        </h3>
        {result.documentType ? (
          <span className="clarify-chip">{result.documentType}</span>
        ) : null}
        <p className="clarify-lede">{result.summary || result.from || "Text"}</p>
        {result.from ? (
          <p className="clarify-from" lang="en">
            From {result.from}
          </p>
        ) : null}
      </section>

      {result.actions?.length > 0 && (
        <section className="clarify-card">
          <h3 lang="en">What to do</h3>
          <ol className="clarify-steps-list">
            {result.actions.map((item, index) => (
              <li key={`action-${index}`}>
                <MarginPair
                  quote={item.sourceQuote}
                  lit={lit === item.sourceQuote}
                  note={<span className="clarify-note">{item.step}</span>}
                />
              </li>
            ))}
          </ol>
        </section>
      )}

      {hasKeyFacts && (
        <section className="clarify-key">
          <h3 lang="en">Deadlines and amounts</h3>
          <ul>
            {result.deadlines?.map((item, index) => (
              <li key={`deadline-${index}`}>
                <MarginPair
                  quote={item.sourceQuote}
                  lit={lit === item.sourceQuote}
                  onToggle={() => toggleLit(item.sourceQuote)}
                  note={
                    <>
                      <span className="clarify-fact__value">{item.date}</span>
                      {item.whatHappens ? (
                        <span className="clarify-note">{item.whatHappens}</span>
                      ) : null}
                    </>
                  }
                />
              </li>
            ))}
            {result.amounts?.map((item, index) => (
              <li key={`amount-${index}`}>
                <MarginPair
                  quote={item.sourceQuote}
                  lit={lit === item.sourceQuote}
                  onToggle={() => toggleLit(item.sourceQuote)}
                  note={
                    <>
                      <span className="clarify-fact__value">{item.amount}</span>
                      {item.whatFor ? <span className="clarify-note">{item.whatFor}</span> : null}
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {result.contacts?.length > 0 && (
        <section className="clarify-card">
          <h3 lang="en">Who to contact</h3>
          <ul>
            {result.contacts.map((item, index) => (
              <li key={`contact-${index}`}>
                <MarginPair
                  quote={item.sourceQuote}
                  note={
                    <span className="clarify-note">
                      <strong>{item.name}</strong>
                      {item.how ? ` — ${item.how}` : ""}
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {result.unclear?.length > 0 && (
        <section className="clarify-card">
          <h3 lang="en">Not sure</h3>
          <ul>
            {result.unclear.map((item, index) => (
              <li key={`unclear-${index}`}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {result.unconfirmed?.length > 0 && (
        <section className="clarify-card">
          <h3 lang="en">Couldn't confirm</h3>
          <ul>
            {result.unconfirmed.map((item, index) => (
              <li key={`unconfirmed-${index}`}>
                <MarginPair
                  quote={item.sourceQuote}
                  confirmed={false}
                  note={
                    <span className="clarify-note" lang="en">
                      Couldn't confirm this. Check the original.
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="clarify-actions">
        <button
          type="button"
          className="clarify-listen"
          lang="en"
          aria-pressed={listenState === "playing"}
          onClick={toggleSpeak}
        >
          {listenState === "playing"
            ? "Stop"
            : listenState === "loading"
              ? "Getting the voice…"
              : "Listen"}
        </button>
        <button type="button" className="clarify-textlink" lang="en" onClick={onCopy}>
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="clarify-textlink" lang="en" onClick={onStartOver}>
          Start over
        </button>
      </div>
      <p className="clarify-speech-note" role="status" lang="en">
        {speechNote}
      </p>
      <p className="clarify-disclaimer" lang="en">
        {DISCLAIMER}
      </p>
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
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [sample, setSample] = useState(false);
  const [step, setStep] = useState("add");
  const [copied, setCopied] = useState(false);
  const [checkError, setCheckError] = useState("");
  const addRef = useRef(null);
  const checkRef = useRef(null);
  const alertRef = useRef(null);
  const resultHeadingRef = useRef(null);
  const abortRef = useRef(null);
  const cancelRef = useRef(false);
  const focusKey = `${step}|${error}|${checkError}|${result ? "ready" : ""}`;
  const lastFocusKey = useRef(focusKey);

  const hasLetter = useMemo(
    () => Boolean(file) || Boolean(text.trim()),
    [file, text]
  );
  const tryExampleRef = useRef(tryExample);
  tryExampleRef.current = tryExample;

  useEffect(() => {
    function onTryExample() {
      tryExampleRef.current();
    }
    window.addEventListener("texligent-try-example", onTryExample);
    return () => window.removeEventListener("texligent-try-example", onTryExample);
  }, []);

  useEffect(() => {
    if (lastFocusKey.current === focusKey) return;
    lastFocusKey.current = focusKey;
    if (checkError) {
      checkRef.current?.focus();
      return;
    }
    if (error) {
      alertRef.current?.focus();
      return;
    }
    if (step === "understand") {
      resultHeadingRef.current?.focus();
      return;
    }
    (step === "check" ? checkRef : addRef).current?.focus();
  }, [focusKey, step, error, checkError]);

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
    if (!isClarifyPhoto(nextFile)) {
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
    setSample(false);
    setError("");
    setCheckError("");
    setCopied(false);
    setStep("add");
    window.dispatchEvent(new CustomEvent("texligent-reset"));
  }

  function tryExample() {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview("");
    setText("");
    setError("");
    setCopied(false);
    setSample(true);
    setResult(SAMPLE_RESULT);
    setStep("understand");
    markExplained();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    if (!accepted) {
      setError("");
      setCheckError(CHECK_MESSAGE);
      return;
    }
    if (!hasLetter) {
      setError("Upload a file or paste the text first.");
      setStep("add");
      return;
    }
    setLoading(true);
    setStage(file ? "reading" : "writing");
    setError("");
    setCheckError("");
    setResult(null);
    setCopied(false);
    const controller = new AbortController();
    abortRef.current = controller;
    cancelRef.current = false;
    const timer = setTimeout(() => controller.abort(), CLARIFY_WAIT_MS);
    try {
      const image = file ? await compressImage(file) : null;
      const next = await clarifyLetter({
        file: image,
        text: file ? undefined : text.trim(),
        language,
        onStage: setStage,
        signal: controller.signal,
      });
      setSample(false);
      setResult(next);
      setStep("understand");
      markExplained();
    } catch (err) {
      if (err?.name === "AbortError") {
        setError(
          cancelRef.current
            ? "Stopped. Your text is still here."
            : "That took too long. Your text is still here. Try again."
        );
      } else {
        setError(err.message || "We couldn't clarify that text.");
      }
    } finally {
      clearTimeout(timer);
      abortRef.current = null;
      setLoading(false);
      setStage("");
    }
  }

  function cancelClarify() {
    cancelRef.current = true;
    abortRef.current?.abort();
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(resultText(result));
      setCopied(true);
    } catch {
      setError("Couldn't copy. Select the text instead.");
    }
  }

  const statusText = loading
    ? STAGE_LABEL[stage] || STAGE_LABEL.writing
    : copied
      ? "Copied"
      : result && step === "understand"
        ? "Explanation ready"
        : "";

  return (
    <form className="clarify" onSubmit={handleSubmit}>
      <p className="clarify-status" role="status" lang="en">
        {statusText}
      </p>
      <p
        ref={alertRef}
        className="clarify-error"
        role="alert"
        lang="en"
        tabIndex={-1}
      >
        {error}
      </p>
      {step !== "understand" && (
      <ol className="clarify-progress" aria-label="Steps">
        {STEPS.map((item, index) => {
          const currentIndex = STEPS.findIndex((entry) => entry.id === step);
          const locked = item.id === "understand" && !result;
          const current = step === item.id;
          const upcoming = index > currentIndex;
          const className = [
            current ? "is-current" : "",
            upcoming ? "is-upcoming" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <li key={item.id}>
              <button
                type="button"
                className={className || undefined}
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
      )}

      {step === "add" && (
        <div className="clarify-panel">
          <label className={hasLetter ? "clarify-photo is-quiet" : "clarify-photo"}>
            <input
              ref={addRef}
              type="file"
              accept={CLARIFY_PHOTO_ACCEPT}
              onChange={(event) => {
                chooseFile(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
            <UploadIcon />
            <span className="clarify-photo__wide">Upload a file</span>
            <span className="clarify-photo__narrow">Take a photo or upload</span>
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
          <button type="button" className="clarify-example" onClick={tryExample}>
            No letter handy? <span className="clarify-example__action">Try an example</span>
          </button>
          {hasLetter ? (
            <button type="button" className="clarify-next" onClick={goToCheck}>
              Continue
            </button>
          ) : null}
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
          <p className="clarify-cover">Cover your personal info first.</p>
          <label className="clarify-check">
            <input
              ref={checkRef}
              type="checkbox"
              checked={accepted}
              aria-invalid={checkError ? "true" : undefined}
              aria-describedby={checkError ? "clarify-check-error" : undefined}
              onChange={(event) => {
                setAccepted(event.target.checked);
                if (event.target.checked) {
                  setError("");
                  setCheckError("");
                }
              }}
            />
            <span>I have covered personal info, or this is a sample.</span>
          </label>
          <p id="clarify-check-error" className="clarify-error" role="alert">
            {checkError}
          </p>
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
          {language.toLowerCase().startsWith("en") ? null : (
            <p className="clarify-hint" lang="en">
              Buttons and headings stay in English.
            </p>
          )}
          <button
            type="submit"
            className="clarify-next"
            aria-disabled={loading ? "true" : undefined}
          >
            Clarify
          </button>
          {loading ? (
            <button type="button" className="clarify-next clarify-next--quiet" onClick={cancelClarify}>
              Cancel
            </button>
          ) : null}
        </div>
      )}

      {step === "understand" && result && (
        <Result
          result={result}
          rtl={isRtl(language)}
          language={language}
          sample={sample}
          copied={copied}
          headingRef={resultHeadingRef}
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
