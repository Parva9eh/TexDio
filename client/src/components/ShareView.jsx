import { useEffect, useState } from "react";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import AudioPlayer from "./AudioPlayer.jsx";
import { API_BASE } from "../config/api.js";

async function fetchShare(token) {
  const response = await fetch(`${API_BASE}/share/${token}`);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error ?? "This share link is invalid or has expired.");
  }
  return data;
}

export default function ShareView({ token, onPrivacyClick }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchShare(token)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  const resolvedAudio =
    data?.audioReady && token ? `${API_BASE}/share/${token}/audio` : null;

  return (
    <div className="app">
      <Header onPrivacyClick={onPrivacyClick} />
      <main className="main">
        <div className="card">
          <h1 className="step-section__title">Shared TexDio result</h1>
          {loading && (
            <div className="loading" role="status" aria-live="polite">
              <div className="spinner" />
              Loading…
            </div>
          )}
          {error && (
            <p className="alert alert--error" role="alert">
              {error}
            </p>
          )}
          {data && (
            <>
              {data.detectedLanguageName && (
                <p className="language-hint">
                  Language: {data.detectedLanguageName}
                </p>
              )}
              <pre className="share-view__text">
                {data.translatedText ?? data.text}
              </pre>
              {resolvedAudio ? (
                <div className="share-view__audio">
                  <p className="share-view__audio-note">Shared audio</p>
                  <AudioPlayer src={resolvedAudio} label="Shared audio" />
                </div>
              ) : (
                <p className="share-view__audio-note">
                  No audio was shared with this link.
                </p>
              )}
              <a href="/" className="btn btn-primary">
                Try TexDio
              </a>
            </>
          )}
        </div>
      </main>
      <Footer onPrivacyClick={onPrivacyClick} />
    </div>
  );
}
