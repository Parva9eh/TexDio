import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import { getHealth, getRegions, getJob } from "./api/client.js";
import { FALLBACK_REGIONS } from "./config/regions.js";
import { saveSession, loadSession, clearSession } from "./utils/session.js";
import { trackEvent } from "./utils/analytics.js";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import FeatureStrip from "./components/FeatureStrip.jsx";
import Stepper from "./components/Stepper.jsx";
import StepSection from "./components/StepSection.jsx";
import Alert from "./components/Alert.jsx";
import DemoNotice from "./components/DemoNotice.jsx";
import ImageInput from "./components/ImageInput.jsx";
import TextEntry from "./components/TextEntry.jsx";
import TextAudioStep from "./components/TextAudioStep.jsx";
import Footer from "./components/Footer.jsx";
import PrivacyModal from "./components/PrivacyModal.jsx";
import ClarifyLetter from "./components/ClarifyLetter.jsx";
import SamplePreview from "./components/SamplePreview.jsx";
import uploadIcon from "./assets/icons/upload.svg";
import musicIcon from "./assets/icons/music-note.svg";
import {
  hydrateOwnerTokenFromSession,
  setOwnerToken,
  clearOwnerTokens,
  getOwnerToken,
} from "./utils/session.js";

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
      title: "Paste or type your text",
      description:
        "Need text from a photo? Switch to the Upload Image step.",
    };
  }

  return {
    title: "Review, translate & generate audio",
    description:
      "Edit the text, choose a language and voice, preview the voice, then generate audio when ready.",
  };
}

function initialProductMode() {
  const host = window.location.hostname;
  const params = new URLSearchParams(window.location.search);
  if (host.startsWith("texligent") || params.has("texligent")) return "texligent";
  return "texdio";
}

function initialStep() {
  const session = loadSession();
  if (session?.step === 1 && !session.jobId) return 1;
  return 0;
}

export default function App() {
  const [productMode] = useState(initialProductMode);

  useEffect(() => {
    document.title =
      productMode === "texligent"
        ? "Texligent: understand any text"
        : "TexDio — Image to Text & Audio";

    const texligent = productMode === "texligent";
    const theme = document.querySelector('meta[name="theme-color"]');
    if (theme) theme.setAttribute("content", texligent ? "#0F5257" : "#1a237e");

    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) {
      manifest.setAttribute("href", texligent ? "/manifest.json" : "/manifest-texdio.json");
    }

    const icons = texligent
      ? {
          svg: "/favicon-texligent.svg",
          png32: "/favicon-texligent-32.png",
          ico: "/favicon-texligent.ico",
          apple: "/apple-touch-icon-texligent.png",
        }
      : {
          svg: "/favicon.svg",
          png32: "/favicon-32.png",
          ico: "/favicon.ico",
          apple: "/apple-touch-icon.png",
        };
    const setIcon = (selector, href) => {
      const link = document.querySelector(selector);
      if (link) link.setAttribute("href", href);
    };
    setIcon('link[rel="icon"][type="image/svg+xml"]', icons.svg);
    setIcon('link[rel="icon"][sizes="32x32"]', icons.png32);
    setIcon('link[rel="icon"][type="image/x-icon"]', icons.ico);
    setIcon('link[rel="apple-touch-icon"]', icons.apple);

    const added = [];
    if (texligent) {
      for (const icon of [
        { href: "/favicon-texligent-16.png", sizes: "16x16" },
        { href: "/favicon-texligent-192.png", sizes: "192x192" },
        { href: "/favicon-texligent-512.png", sizes: "512x512" },
      ]) {
        const link = document.createElement("link");
        link.rel = "icon";
        link.type = "image/png";
        link.sizes = icon.sizes;
        link.href = icon.href;
        document.head.appendChild(link);
        added.push(link);
      }
    }
    return () => {
      added.forEach((link) => link.remove());
    };
  }, [productMode]);
  const [step, setStep] = useState(initialStep);
  const [regions, setRegions] = useState(FALLBACK_REGIONS);
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [errorRecovery, setErrorRecovery] = useState(null);
  const [success, setSuccess] = useState(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [demoLimits, setDemoLimits] = useState(null);
  const ignoreSessionRestoreRef = useRef(false);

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
    ignoreSessionRestoreRef.current = true;
    setStep(0);
    setJob(null);
    setError(null);
    setErrorRecovery(null);
    setSuccess(null);
    clearSession();
    clearOwnerTokens();
    trackEvent("session_reset");
  }, []);

  useEffect(() => {
    hydrateOwnerTokenFromSession();

    getHealth().then((health) => {
      if (health?.demoMode) {
        setDemoLimits(health.limits ?? {});
      }
    });

    getRegions()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setRegions(data);
        }
      })
      .catch((err) => handleError(err.message));
  }, [handleError]);

  useEffect(() => {
    const session = loadSession();
    if (!session) return undefined;

    if (session.jobId && session.ownerToken) {
      setOwnerToken(session.jobId, session.ownerToken);
      let cancelled = false;
      getJob(session.jobId)
        .then((restoredJob) => {
          if (cancelled || ignoreSessionRestoreRef.current) return;
          if (restoredJob.status === "ready") {
            setJob(restoredJob);
            setStep(session.step ?? 1);
            trackEvent("session_resumed", { step: session.step });
          } else {
            clearSession();
            clearOwnerTokens();
          }
        })
        .catch(() => {
          if (cancelled || ignoreSessionRestoreRef.current) return;
          clearSession();
          clearOwnerTokens();
        });
      return () => {
        cancelled = true;
      };
    }

    if (session.step === 1 && !session.jobId) {
      trackEvent("session_resumed", { step: 1 });
      return undefined;
    }

    if (session.jobId && !session.ownerToken) {
      clearSession();
    }
    return undefined;
  }, []);

  useEffect(() => {
    saveSession({
      jobId: job?.id ?? null,
      ownerToken: job?.id ? getOwnerToken(job.id) : null,
      step,
    });
  }, [job?.id, step]);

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

  function handleJobCreated(newJob) {
    ignoreSessionRestoreRef.current = true;
    if (newJob?.id && newJob?.ownerToken) {
      setOwnerToken(newJob.id, newJob.ownerToken);
    }
    setJob(newJob);
    if (step === 0) {
      setStep(1);
    }
    handleSuccess(
      step === 0
        ? "Text extracted — review and edit below."
        : "Text ready — choose a language and voice."
    );
  }

  function handleStepClick(targetStep) {
    ignoreSessionRestoreRef.current = true;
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

  const stepInfo = getStepContent(step, Boolean(job));

  return (
    <div className={productMode === "texligent" ? "app app--texligent" : "app"}>
      <Header
        onPrivacyClick={() => setPrivacyOpen(true)}
        productMode={productMode}
      />
      {productMode === "texligent" ? (
        <div className="texligent-frame">
          <Hero productMode={productMode} />
          <main className="main">
            <div className="clarify-stage">
              <div className="card card-enter">
                <ClarifyLetter />
              </div>
              <SamplePreview />
            </div>
          </main>
        </div>
      ) : (
      <>
      <Hero productMode={productMode} />
      <FeatureStrip />

      <main className="main">
        <div className={`card card-enter card--step-${step}`}>
          <Stepper
            steps={STEPS}
            currentStep={step}
            onStepClick={handleStepClick}
          />

          <DemoNotice step={step} hasJob={Boolean(job)} limits={demoLimits} />

          <StepSection
            title={stepInfo.title}
            description={stepInfo.description}
            active
          >
            {step === 0 && (
              <ImageInput
                demoLimits={demoLimits}
                onJobCreated={handleJobCreated}
                onError={handleError}
              />
            )}

            {step === 1 && !job && (
              <TextEntry
                demoLimits={demoLimits}
                onJobCreated={handleJobCreated}
                onError={handleError}
              />
            )}

            {step === 1 && job && (
              <TextAudioStep
                job={job}
                regions={regions}
                demoLimits={demoLimits}
                onError={handleError}
                statusMessage={success}
                onClearStatus={() => setSuccess(null)}
              />
            )}
          </StepSection>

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
      </>
      )}

      {productMode === "texdio" && (
      <section className="info-section" aria-label="About TexDio">
        <div className="info-section__inner">
          <Suspense fallback={<div className="loading"><div className="spinner" />Loading…</div>}>
            <HowItWorks />
            <UseCases />
          </Suspense>
        </div>
      </section>
      )}

      <Footer
        onPrivacyClick={() => setPrivacyOpen(true)}
        productMode={productMode}
      />
      <PrivacyModal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        productMode={productMode}
      />
    </div>
  );
}