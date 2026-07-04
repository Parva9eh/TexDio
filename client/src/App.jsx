import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { getRegions, getJob } from "./api/client.js";
import { saveSession, loadSession, clearSession } from "./utils/session.js";
import { trackEvent } from "./utils/analytics.js";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import FeatureStrip from "./components/FeatureStrip.jsx";
import Stepper from "./components/Stepper.jsx";
import StepSection from "./components/StepSection.jsx";
import Alert from "./components/Alert.jsx";
import ImageInput from "./components/ImageInput.jsx";
import TextEntry from "./components/TextEntry.jsx";
import LanguageSelect from "./components/LanguageSelect.jsx";
import Footer from "./components/Footer.jsx";
import PrivacyNotice from "./components/PrivacyNotice.jsx";
import PrivacyModal from "./components/PrivacyModal.jsx";
import ResumeBanner from "./components/ResumeBanner.jsx";
import uploadIcon from "./assets/icons/upload.svg";
import musicIcon from "./assets/icons/music-note.svg";

const HowItWorks = lazy(() => import("./components/HowItWorks.jsx"));
const UseCases = lazy(() => import("./components/UseCases.jsx"));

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
  const [pendingSession, setPendingSession] = useState(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);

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
    setPendingSession(null);
    clearSession();
    trackEvent("session_reset");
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

    setPendingSession(session);
    setRestoringSession(false);
  }, []);

  useEffect(() => {
    if (pendingSession) return;
    saveSession({ jobId: job?.id ?? null, step });
  }, [job?.id, step, pendingSession]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setError(null);
        setErrorRecovery(null);
        setPrivacyOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleResumeSession() {
    if (!pendingSession) return;

    if (pendingSession.jobId) {
      try {
        const restoredJob = await getJob(pendingSession.jobId);
        if (restoredJob.status === "ready") {
          setJob(restoredJob);
          setStep(pendingSession.step ?? 1);
          trackEvent("session_resumed", { step: pendingSession.step });
        } else {
          clearSession();
        }
      } catch {
        clearSession();
      }
    } else if (pendingSession.step === 1) {
      setStep(1);
      trackEvent("session_resumed", { step: 1 });
    }

    setPendingSession(null);
  }

  function handleDismissResume() {
    clearSession();
    setPendingSession(null);
    trackEvent("session_dismissed");
  }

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
        <Header onPrivacyClick={() => setPrivacyOpen(true)} />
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
      <Header onPrivacyClick={() => setPrivacyOpen(true)} />
      <Hero />
      <FeatureStrip />

      <main className="main">
        {pendingSession && (
          <ResumeBanner
            onResume={handleResumeSession}
            onDismiss={handleDismissResume}
          />
        )}

        <PrivacyNotice onLearnMore={() => setPrivacyOpen(true)} />

        <div className={`card card-enter card--step-${step}`}>
          <Stepper
            steps={STEPS}
            currentStep={step}
            onStepClick={handleStepClick}
          />

          <StepSection
            title={stepInfo.title}
            description={stepInfo.description}
            active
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
        <Suspense fallback={<div className="loading"><div className="spinner" />Loading…</div>}>
          <HowItWorks />
          <UseCases />
        </Suspense>
      </section>

      <Footer onPrivacyClick={() => setPrivacyOpen(true)} />
      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}