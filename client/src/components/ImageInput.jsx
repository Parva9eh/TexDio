import { useState, useRef } from "react";
import { createJobFromFile, createJobFromUrl } from "../api/client.js";

export default function ImageInput({ onJobCreated, onError }) {
  const [tab, setTab] = useState("upload");
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  async function handleFile(file) {
    if (!file?.type.startsWith("image/")) {
      onError("Please select a valid image file.");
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
      onError("Please enter an image URL.");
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
    <div>
      <div className="tabs" role="tablist">
        <button
          role="tab"
          className={`tab ${tab === "upload" ? "active" : ""}`}
          onClick={() => setTab("upload")}
          aria-selected={tab === "upload"}
        >
          Upload
        </button>
        <button
          role="tab"
          className={`tab ${tab === "url" ? "active" : ""}`}
          onClick={() => setTab("url")}
          aria-selected={tab === "url"}
        >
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
          <span className="dropzone-label">
            <strong>Click to browse</strong> or drag and drop an image here
          </span>
        </div>
      )}

      {tab === "url" && (
        <form className="url-form" onSubmit={handleUrlSubmit}>
          <input
            type="url"
            placeholder="https://example.com/image.jpg"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-label="Image URL"
          />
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
        <img src={preview} alt="Uploaded preview" className="preview-image" />
      )}
    </div>
  );
}