import { useState, useEffect } from "react";
import { getRegions } from "./api/client.js";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import FeatureStrip from "./components/FeatureStrip.jsx";
import ImageInput from "./components/ImageInput.jsx";
import LanguageSelect from "./components/LanguageSelect.jsx";
import uploadIcon from "./assets/icons/upload.svg";
import musicIcon from "./assets/icons/music-note.svg";

const STEPS = [
  { id: 0, label: "Upload Image", icon: uploadIcon },
  { id: 1, label: "Language & Voice", icon: musicIcon },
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
        <Header />
        <main className="main main--centered">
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
      <Header />
      <Hero />
      <FeatureStrip />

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
                <span className="step__icon" aria-hidden="true">
                  <img src={s.icon} alt="" />
                </span>
                <span className="step__label">{s.label}</span>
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

      <footer className="footer">
        <p>
          TexDio helps people with communication and learning challenges by
          turning text-based images into editable text and downloadable audio.
        </p>
      </footer>
    </div>
  );
}
