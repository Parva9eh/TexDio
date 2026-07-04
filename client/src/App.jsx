import { useState, useEffect, useCallback } from "react";
import { getRegions, getJob } from "./api/client.js";
import { saveSession, loadSession, clearSession } from "./utils/session.js";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import FeatureStrip from "./components/FeatureStrip.jsx";
import HowItWorks from "./components/HowItWorks.jsx";
import UseCases from "./components/UseCases.jsx";
import PrivacyNotice from "./components/PrivacyNotice.jsx";
import Stepper from "./components/Stepper.jsx";
import StepSection from "./components/StepSection.jsx";
import Alert from "./components/Alert.jsx";
import ImageInput from "./components/ImageInput.jsx";
import TextEntry from "./components/TextEntry.jsx";
import LanguageSelect from "./components/LanguageSelect.jsx";
import Footer from "./components/Footer.jsx";
import uploadIcon from "./assets/icons/upload.svg";
import musicIcon from "./assets/icons/music-note.svg";

const STEPS = [
  { id: 0, label: "Upload Image", icon: uploadIcon },
  { id: 1, label: "Text & Audio", icon: musicIcon },
];

const UPLOAD_STEP_CONTENT = {
  title: "Upload your image",
  description:
    "Add a photo or image link. TexDio will detect the language and extract the text.",
};

function getStepContent(step, hasJob) {
  if (step === 0) {
    return UPLOAD_STEP_CONTENT;
  }

  if (!hasJob) {
    return {
      title: "Add your text",
      description:
        "Paste or type your text below. To extract text from a photo, use the Upload Image step.",
    };
  }

  return {
    title: "Review, translate & generate audio",
    description:
      "Edit the text, choose a language and voice, preview the voice, then generate audio when ready.",
  };
}

export default function App() {
  const [step, setStep] = useState(0);
  const [regions, setRegions] = useState([]);
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [errorRecovery, setErrorRecovery] = useState(null);
  const [success, setSuccess] = useState(null);
  const [loadingRegions, setLoadingRegions] = useState(true);
  const [restoringSession, setRestoringSession] = useState(true);
  const handleError = useCallback((message, recovery = null) => {
    setError(message);
    setErrorRecovery(recovery);
    setSuccess(null);
  }, []);

  const handleSuccess = useCallback((message) => {
    setSuccess(message);
    setError(null);
    setErrorRecovery(null);
  }, []);

  const handleReset = useCallback(() => {
    setStep(0);
    setJob(null);
    setError(null);
    setErrorRecovery(null);
    setSuccess(null);
    clearSession();
  }, []);

  useEffect(() => {
    getRegions()
      .then(setRegions)
      .catch((err) => handleError(err.message))
      .finally(() => setLoadingRegions(false));
  }, [handleError]);

  useEffect(() => {
    const session = loadSession();
    if (!session) {
      setRestoringSession(false);
      return;
    }

    if (session.jobId) {
      getJob(session.jobId)
        .then((restoredJob) => {
          if (restoredJob.status === "ready") {
            setJob(restoredJob);
            setStep(session.step ?? 1);
          } else {
            clearSession();
          }
        })
        .catch(() => clearSession())
        .finally(() => setRestoringSession(false));
    } else if (session.step === 1) {
      setStep(1);
      setRestoringSession(false);
    } else {
      setRestoringSession(false);
    }
  }, []);

  useEffect(() => {
    saveSession({ jobId: job?.id ?? null, step });
  }, [job?.id, step]);

  function handleJobCreated(newJob) {
    setJob(newJob);
    if (step === 0) {
      setStep(1);
    }
    handleSuccess(
      step === 0
        ? "Text extracted! Review it below, then preview a voice or generate audio."
        : "Text ready! Choose a language and voice below."
    );
  }

  function handleStepClick(targetStep) {
    setStep(targetStep);
    setError(null);
    setErrorRecovery(null);
    setSuccess(null);
  }

  function handleErrorRecovery() {
    if (errorRecovery?.action === "reset") {
      handleReset();
      return;
    }
    setError(null);
    setErrorRecovery(null);
  }

  if (loadingRegions || restoringSession) {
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

  const stepInfo = getStepContent(step, Boolean(job));

  return (
    <div className="app">
      <Header />
      <Hero />
      <FeatureStrip />

      <main className="main">
        <PrivacyNotice />

        <div className="card card-enter">
          <Stepper
            steps={STEPS}
            currentStep={step}
            onStepClick={handleStepClick}
          />

          <StepSection
            title={stepInfo.title}
            description={stepInfo.description}
          >
            {step === 0 && (
              <ImageInput
                onJobCreated={handleJobCreated}
                onError={handleError}
              />
            )}

            {step === 1 && !job && (
              <TextEntry
                onJobCreated={handleJobCreated}
                onError={handleError}
              />
            )}

            {step === 1 && job && (
              <LanguageSelect
                job={job}
                regions={regions}
                onError={handleError}
                onSuccess={handleSuccess}
              />
            )}
          </StepSection>

          <Alert variant="success" message={success} />

          <Alert
            variant="error"
            message={error}
            action={
              error
                ? {
                    label:
                      errorRecovery?.label ??
                      (step > 0 ? "Start over" : "Dismiss"),
                    onClick: errorRecovery
                      ? handleErrorRecovery
                      : step > 0
                        ? handleReset
                        : () => {
                            setError(null);
                            setErrorRecovery(null);
                          },
                  }
                : null
            }
          />

          <div className="actions">
            {step > 0 && (
              <button
                className="btn btn-secondary"
                onClick={() => setStep(step - 1)}
              >
                Back
              </button>
            )}
            {(step === 1 || job) && (
              <button className="btn btn-secondary" onClick={handleReset}>
                Start over
              </button>
            )}
          </div>
        </div>
      </main>

      <section className="info-section" aria-label="About TexDio">
        <HowItWorks />
        <UseCases />
      </section>

      <Footer />
    </div>
  );
}