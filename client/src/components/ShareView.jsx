import { useEffect, useState } from "react";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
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

  return (
    <div className="app">
      <Header onPrivacyClick={onPrivacyClick} />
      <main className="main">
        <div className="card">
          <h1 className="step-section__title">Shared TexDio result</h1>
          {loading && (
            <div className="loading">
              <div className="spinner" />
              Loading…
            </div>
          )}
          {error && <p className="alert alert--error">{error}</p>}
          {data && (
            <>
              {data.detectedLanguageName && (
                <p className="language-hint">Language: {data.detectedLanguageName}</p>
              )}
              <pre className="share-view__text">{data.translatedText ?? data.text}</pre>
              {data.audioReady && (
                <p className="share-view__audio-note">
                  Audio was generated for this session. Open TexDio to create your own.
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