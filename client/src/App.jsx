import { useState, useEffect } from "react";
import { getRegions } from "./api/client.js";
import ImageInput from "./components/ImageInput.jsx";
import LanguageSelect from "./components/LanguageSelect.jsx";

const STEPS = [
  { id: 0, label: "Upload image" },
  { id: 1, label: "Language & voice" },
];

export default function App() {
  const [step, setStep] = useState(0);
  const [regions, setRegions] = useState([]);
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [loadingRegions, setLoadingRegions] = useState(true);

  useEffect(() => {
    getRegions()
      .then(setRegions)
      .catch((err) => setError(err.message))
      .finally(() => setLoadingRegions(false));
  }, []);

  function handleJobCreated(newJob) {
    setJob(newJob);
    setStep(1);
    setError(null);
  }

  function handleReset() {
    setStep(0);
    setJob(null);
    setError(null);
  }

  if (loadingRegions) {
    return (
      <div className="app">
        <header className="header">
          <h1>TexDio</h1>
        </header>
        <main className="main">
          <div className="loading">
            <div className="spinner" />
            Loading…
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <h1>TexDio</h1>
        <p>Turn images of text into editable text and audio</p>
      </header>

      <main className="main">
        <div className="card">
          <nav className="stepper" aria-label="Progress">
            {STEPS.map((s) => (
              <div
                key={s.id}
                className={`step ${
                  step === s.id ? "active" : step > s.id ? "done" : ""
                }`}
              >
                <span>
                  {s.id + 1}. {s.label}
                </span>
              </div>
            ))}
          </nav>

          {step === 0 && (
            <ImageInput onJobCreated={handleJobCreated} onError={setError} />
          )}

          {step === 1 && job && (
            <LanguageSelect job={job} regions={regions} onError={setError} />
          )}

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <div className="actions">
            {step > 0 && (
              <button
                className="btn btn-secondary"
                onClick={() => setStep(step - 1)}
              >
                Back
              </button>
            )}
            {step === 1 && (
              <button className="btn btn-secondary" onClick={handleReset}>
                Start over
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}