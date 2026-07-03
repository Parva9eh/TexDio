import { useState, useRef } from "react";
import { createJobFromFile, createJobFromUrl } from "../api/client.js";
import uploadIcon from "../assets/icons/upload.svg";
import linkIcon from "../assets/icons/link.svg";

export default function ImageInput({ onJobCreated, onError }) {
  const [tab, setTab] = useState("upload");
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  async function handleFile(file) {
    if (!file?.type.startsWith("image/")) {
      onError(
        "Please choose a JPEG, PNG, or WebP image file."
      );
      return;
    }

    setPreview(URL.createObjectURL(file));
    setLoading(true);
    onError(null);

    try {
      const job = await createJobFromFile(file);
      onJobCreated(job);
    } catch (err) {
      onError(err.message);
      setPreview(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleUrlSubmit(e) {
    e.preventDefault();
    if (!url.trim()) {
      onError("Please enter a valid image link.");
      return;
    }

    setPreview(url);
    setLoading(true);
    onError(null);

    try {
      const job = await createJobFromUrl(url.trim());
      onJobCreated(job);
    } catch (err) {
      onError(err.message);
      setPreview(null);
    } finally {
      setLoading(false);
    }
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  return (
    <div className="image-input">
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
          className={`tab ${tab === "url" ? "active" : ""}`}
          onClick={() => setTab("url")}
          aria-selected={tab === "url"}
        >
          <img src={linkIcon} alt="" aria-hidden="true" />
          Image URL
        </button>
      </div>

      {tab === "upload" && (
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
            accept="image/*"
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
          <span className="dropzone-hint">JPEG, PNG, or WebP up to 10 MB</span>
        </div>
      )}

      {tab === "url" && (
        <form className="url-form" onSubmit={handleUrlSubmit}>
          <div className="url-form__field">
            <img src={linkIcon} alt="" aria-hidden="true" />
            <input
              type="url"
              placeholder="https://example.com/image.jpg"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              aria-label="Image URL"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            Submit
          </button>
        </form>
      )}

      {loading && (
        <div className="loading" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          Extracting text from image…
        </div>
      )}

      {preview && !loading && (
        <div className="preview">
          <img src={preview} alt="Uploaded preview" className="preview-image" />
        </div>
      )}
    </div>
  );
}