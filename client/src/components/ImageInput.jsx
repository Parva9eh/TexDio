import { useState, useRef, useEffect } from "react";
import { createJobFromFile, createJobFromUrl } from "../api/client.js";
import { looksLikeImageUrl } from "../utils/urlValidation.js";
import { isImageFile, isBrowserDisplayable } from "../utils/imageFile.js";
import { trackEvent } from "../utils/analytics.js";
import uploadIcon from "../assets/icons/upload.svg";
import linkIcon from "../assets/icons/link.svg";
import Skeleton from "./Skeleton.jsx";
import ProcessingTimeline from "./ProcessingTimeline.jsx";
import CheckmarkBurst from "./CheckmarkBurst.jsx";

const TIPS = [
  "Use good lighting and a straight angle",
  "Printed text works best — avoid heavy blur",
  "Crop to the text area when possible",
];

const TIMELINE_PHASES = ["upload", "read", "detect"];

export default function ImageInput({ demoLimits, onJobCreated, onError }) {
  const urlUploadLocked = demoLimits?.urlUpload === false;
  const [tab, setTab] = useState("upload");
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState(null);
  const [previewIsBlob, setPreviewIsBlob] = useState(false);
  const [loading, setLoading] = useState(false);
  const [timelinePhase, setTimelinePhase] = useState("upload");
  const [showSuccess, setShowSuccess] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const inputRef = useRef(null);
  const timelineTimer = useRef(null);

  const urlWarning =
    tab === "url" && url.trim() && !looksLikeImageUrl(url.trim())
      ? "This link may not point to an image. Use a direct link ending in .jpg, .png, or similar."
      : null;

  useEffect(() => {
    return () => {
      if (timelineTimer.current) clearInterval(timelineTimer.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewIsBlob && preview) URL.revokeObjectURL(preview);
    };
  }, [preview, previewIsBlob]);

  function clearPreview() {
    if (previewIsBlob && preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setPreviewIsBlob(false);
  }

  function setFilePreview(file) {
    clearPreview();
    if (isBrowserDisplayable(file)) {
      setPreview(URL.createObjectURL(file));
      setPreviewIsBlob(true);
    }
  }

  function startTimeline() {
    setTimelinePhase("upload");
    let index = 0;
    timelineTimer.current = setInterval(() => {
      index = Math.min(index + 1, TIMELINE_PHASES.length - 1);
      setTimelinePhase(TIMELINE_PHASES[index]);
      if (index >= TIMELINE_PHASES.length - 1) {
        clearInterval(timelineTimer.current);
      }
    }, 1200);
  }

  function stopTimeline() {
    if (timelineTimer.current) clearInterval(timelineTimer.current);
  }

  async function processJob(createFn) {
    setLoading(true);
    setShowSuccess(false);
    onError(null);
    startTimeline();

    try {
      const job = await createFn();
      stopTimeline();
      setTimelinePhase("detect");
      setShowSuccess(true);
      trackEvent("upload_success", { sourceType: job.sourceType });
      onJobCreated(job);
      setTimeout(() => setShowSuccess(false), 2000);
    } catch (err) {
      stopTimeline();
      trackEvent("upload_error", { message: err.message });
      throw err;
    } finally {
      setLoading(false);
    }
  }

  async function handleFile(file) {
    if (!isImageFile(file)) {
      onError("Please choose a JPEG, PNG, WebP, or HEIC image file.", {
        label: "Try again",
        action: "reset",
      });
      return;
    }

    setFilePreview(file);

    try {
      await processJob(() => createJobFromFile(file));
    } catch (err) {
      onError(err.message, { label: "Try another image", action: "reset" });
      clearPreview();
    }
  }

  async function handleUrlSubmit(e) {
    e.preventDefault();
    if (urlUploadLocked) return;
    if (!url.trim()) {
      onError("Please enter a valid image link.");
      return;
    }

    clearPreview();
    setPreview(url.trim());

    try {
      await processJob(() => createJobFromUrl(url.trim()));
    } catch (err) {
      onError(err.message, { label: "Check your link", action: "reset" });
      clearPreview();
    }
  }

  async function handleSampleDemo() {
    setSampleLoading(true);
    onError(null);

    try {
      const response = await fetch("/samples/sample.png");
      const blob = await response.blob();
      const file = new File([blob], "sample.png", { type: "image/png" });
      setFilePreview(file);
      setTab("upload");
      await processJob(() => createJobFromFile(file));
    } catch (err) {
      onError(err.message ?? "Couldn't load the sample image.");
      clearPreview();
    } finally {
      setSampleLoading(false);
    }
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  return (
    <div
      className={`image-input panel-enter${loading ? " image-input--processing" : ""}`}
    >
      <div className="demo-row">
        <button
          type="button"
          className="btn btn-secondary btn--compact demo-btn"
          onClick={handleSampleDemo}
          disabled={loading || sampleLoading}
        >
          {sampleLoading ? "Loading sample…" : "Try with sample image"}
        </button>
      </div>

      <div className="tabs" role="tablist">
        <button
          role="tab"
          className={`tab ${tab === "upload" ? "active" : ""}`}
          onClick={() => setTab("upload")}
          aria-selected={tab === "upload"}
        >
          <img src={uploadIcon} alt="" aria-hidden="true" />
          Upload
        </button>
        <button
          role="tab"
          type="button"
          className={`tab ${tab === "url" ? "active" : ""}${urlUploadLocked ? " tab--inactive" : ""}`}
          onClick={() => setTab("url")}
          aria-selected={tab === "url"}
          aria-disabled={urlUploadLocked || undefined}
          title={
            urlUploadLocked
              ? "Image URL upload is inactive in the public demo"
              : undefined
          }
        >
          <img src={linkIcon} alt="" aria-hidden="true" />
          Image URL
        </button>
      </div>

      {tab === "upload" && (
        <>
          <div
            className={`dropzone ${dragging ? "dragging" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
            aria-label="Upload an image"
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/*,.heic,.heif"
              onChange={(e) => handleFile(e.target.files[0])}
            />
            <img
              className="dropzone__icon"
              src={uploadIcon}
              alt=""
              aria-hidden="true"
            />
            <span className="dropzone-label">
              <strong>Click to browse</strong> or drag and drop an image here
            </span>
            <span className="dropzone-hint">
              JPEG, PNG, WebP, or HEIC up to 10 MB
            </span>
          </div>
          <ul className="image-tips">
            {TIPS.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </>
      )}

      {tab === "url" && (
        <form
          className={`url-form${urlUploadLocked ? " url-form--inactive" : ""}`}
          onSubmit={handleUrlSubmit}
        >
          {urlUploadLocked && (
            <p className="url-form__inactive-notice" role="status">
              Image URL upload is inactive in the public demo. Use file upload or
              the sample image instead.
            </p>
          )}
          <div className="url-form__row">
            <div className="url-form__field">
              <img src={linkIcon} alt="" aria-hidden="true" />
              <input
                type="url"
                placeholder="https://example.com/image.jpg"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                aria-label="Image URL"
                disabled={urlUploadLocked || loading}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary url-form__submit"
              disabled={urlUploadLocked || loading}
            >
              Submit
            </button>
          </div>
          {urlWarning && (
            <p className="url-warning" role="status">
              {urlWarning}
            </p>
          )}
          {url.trim() && looksLikeImageUrl(url.trim()) && !loading && (
            <div className="preview preview--inline">
              <img
                src={url.trim()}
                alt="Link preview"
                className="preview-image"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            </div>
          )}
        </form>
      )}

      {loading && (
        <div className="loading-block" role="status" aria-live="polite">
          <ProcessingTimeline phase={timelinePhase} />
          <Skeleton lines={4} />
        </div>
      )}

      {showSuccess && !loading && (
        <p className="success-inline">
          <CheckmarkBurst show /> Text extracted successfully
        </p>
      )}

      {loading && tab === "upload" && !preview && (
        <p className="preview-processing" role="status">
          Processing your image…
        </p>
      )}

      {preview && !loading && tab === "upload" && (
        <div className="preview">
          <img src={preview} alt="Uploaded preview" className="preview-image" />
        </div>
      )}
    </div>
  );
}
