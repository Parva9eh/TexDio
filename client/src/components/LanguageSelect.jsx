import { useState, useEffect, useMemo } from "react";
import {
  translateJob,
  generateSpeech,
  updateJobText,
  previewVoice,
  getAudioUrl,
  getTextDownloadUrl,
  getBundleDownloadUrl,
} from "../api/client.js";
import textIcon from "../assets/icons/text.svg";
import musicIcon from "../assets/icons/music-note.svg";
import AudioPlayer from "./AudioPlayer.jsx";

function isEnglishLocale(locale) {
  return locale.toLowerCase().startsWith("en");
}

export default function LanguageSelect({ job, regions, onError, onSuccess }) {
  const [language, setLanguage] = useState("en-US");
  const [voice, setVoice] = useState("");
  const [currentJob, setCurrentJob] = useState(job);
  const [editableText, setEditableText] = useState(job.text ?? "");
  const [loading, setLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState(null);
  const [generatingAudio, setGeneratingAudio] = useState(false);
  const [audioKey, setAudioKey] = useState(0);
  const [copyLabel, setCopyLabel] = useState("Copy text");
  const [previewUrl, setPreviewUrl] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [textDirty, setTextDirty] = useState(false);
  const [audioGenerated, setAudioGenerated] = useState(job.audioReady ?? false);

  useEffect(() => {
    setCurrentJob(job);
    setEditableText(job.text ?? "");
    setTextDirty(false);
    setAudioGenerated(job.audioReady ?? false);
  }, [job]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const languages = useMemo(() => {
    const seen = new Set();
    return regions.filter((r) => {
      if (seen.has(r.locale)) return false;
      seen.add(r.locale);
      return true;
    });
  }, [regions]);

  const voices = useMemo(
    () => regions.filter((r) => r.locale === language),
    [regions, language]
  );

  useEffect(() => {
    if (voices.length > 0 && !voices.find((v) => v.voice === voice)) {
      setVoice(voices[0].voice);
    }
  }, [voices, voice]);

  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setShowPreview(false);
  }

  function markAudioStale() {
    setAudioGenerated(false);
    setCurrentJob((prev) => ({ ...prev, audioReady: false }));
  }

  async function saveText() {
    if (!textDirty) return currentJob;
    const updated = await updateJobText(currentJob.id, editableText);
    setCurrentJob(updated);
    setTextDirty(false);
    markAudioStale();
    return updated;
  }

  async function translateForLanguage(targetLang, baseJob = currentJob) {
    if (isEnglishLocale(targetLang)) {
      setCurrentJob((prev) => ({
        ...prev,
        translatedText: null,
        targetLanguage: null,
        audioReady: false,
      }));
      setEditableText(baseJob.text ?? "");
      markAudioStale();
      return;
    }

    setLoading(true);
    setLoadingPhase("translate");
    onError(null);
    try {
      const updated = await translateJob(baseJob.id, targetLang);
      setCurrentJob(updated);
      setEditableText(updated.translatedText ?? "");
      markAudioStale();
    } catch (err) {
      onError(err.message);
    } finally {
      setLoading(false);
      setLoadingPhase(null);
    }
  }

  async function handleLanguageChange(e) {
    const newLang = e.target.value;
    setLanguage(newLang);
    clearPreview();
    onError(null);
    setLoading(true);

    try {
      const savedJob = textDirty ? await saveText() : currentJob;

      if (isEnglishLocale(newLang)) {
        setLoadingPhase(null);
        await translateForLanguage(newLang, savedJob);
      } else {
        setLoadingPhase("translate");
        const updated = await translateJob(savedJob.id, newLang);
        setCurrentJob(updated);
        setEditableText(updated.translatedText ?? "");
        markAudioStale();
      }
    } catch (err) {
      onError(err.message);
    } finally {
      setLoading(false);
      setLoadingPhase(null);
    }
  }

  function handleVoiceChange(e) {
    setVoice(e.target.value);
    clearPreview();
  }

  async function handlePreviewVoice() {
    if (!voice) return;
    onError(null);
    setLoading(true);
    setLoadingPhase("preview");
    try {
      if (textDirty) await saveText();
      const blob = await previewVoice(currentJob.id, voice, language);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(blob));
      setShowPreview(true);
    } catch (err) {
      onError(err.message);
    } finally {
      setLoading(false);
      setLoadingPhase(null);
    }
  }

  async function handleApplyText() {
    onError(null);
    setLoading(true);
    setLoadingPhase("saving");
    try {
      const savedJob = await saveText();
      if (!isEnglishLocale(language)) {
        await translateForLanguage(language, savedJob);
      }
      onSuccess?.("Text saved. Generate audio when you're ready.");
    } catch (err) {
      onError(err.message);
    } finally {
      setLoading(false);
      setLoadingPhase(null);
    }
  }

  async function handleGenerateAudio() {
    onError(null);
    setLoading(true);
    setGeneratingAudio(true);
    setLoadingPhase("speech");
    try {
      const savedJob = textDirty ? await saveText() : currentJob;
      let jobForSpeech = savedJob;

      if (!isEnglishLocale(language)) {
        setLoadingPhase("translate");
        jobForSpeech = await translateJob(savedJob.id, language);
        setCurrentJob(jobForSpeech);
        setEditableText(jobForSpeech.translatedText ?? "");
      }

      setLoadingPhase("speech");
      const updated = await generateSpeech(jobForSpeech.id, voice, language);
      setCurrentJob(updated);
      setAudioGenerated(true);
      setAudioKey((k) => k + 1);
      onSuccess?.("Audio generated — play or download below.");
    } catch (err) {
      onError(err.message, { label: "Try again", action: "retry-speech" });
    } finally {
      setLoading(false);
      setLoadingPhase(null);
      setGeneratingAudio(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(editableText);
      setCopyLabel("Copied!");
      setTimeout(() => setCopyLabel("Copy text"), 2000);
    } catch {
      onError("Couldn't copy text. Please select and copy manually.");
    }
  }

  const topLoadingMessage =
    loadingPhase === "translate" && !generatingAudio
      ? "Translating text…"
      : loadingPhase === "preview"
        ? "Preparing voice preview…"
        : loadingPhase === "saving"
          ? "Saving your edits…"
          : null;

  const generateLoadingMessage =
    loadingPhase === "translate" && generatingAudio
      ? "Translating text…"
      : loadingPhase === "speech"
        ? "Generating audio…"
        : null;

  const languageHint = currentJob.detectedLanguageName
    ? `Detected language: ${currentJob.detectedLanguageName}`
    : job.sourceType === "paste"
      ? "Text added manually — language detection may be limited."
      : "Language detection unavailable for this image.";

  const showTopLoading = loading && !generatingAudio;

  return (
    <div className="language-select panel-enter">
      <p className="language-hint" role="status">
        {languageHint}
      </p>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="language-select">Output language</label>
          <select
            id="language-select"
            value={language}
            onChange={handleLanguageChange}
            disabled={loading}
          >
            {languages.map((r) => (
              <option key={r.locale} value={r.locale}>
                {r.lang}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="voice-select">Voice</label>
          <div className="voice-row">
            <select
              id="voice-select"
              value={voice}
              onChange={handleVoiceChange}
              disabled={loading || voices.length === 0}
            >
              {voices.map((r) => (
                <option key={r.voice} value={r.voice}>
                  {r.gender}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary btn--compact"
              onClick={handlePreviewVoice}
              disabled={loading || !voice}
            >
              Preview voice
            </button>
          </div>
        </div>
      </div>

      {showTopLoading && topLoadingMessage && (
        <div className="loading-inline" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          {topLoadingMessage}
        </div>
      )}

      <div className="text-editor">
        {showPreview && previewUrl && (
          <div className="voice-preview-mini">
            <p className="voice-preview-mini__label">Voice preview</p>
            <AudioPlayer compact src={previewUrl} label="Voice preview" />
          </div>
        )}

        <div className="text-editor__toolbar">
          <label htmlFor="extracted-text">Extracted text</label>
          <div className="text-editor__actions">
            <button
              type="button"
              className="btn btn-secondary btn--compact"
              onClick={handleCopy}
              disabled={!editableText}
            >
              {copyLabel}
            </button>
            {textDirty && (
              <button
                type="button"
                className="btn btn-primary btn--compact"
                onClick={handleApplyText}
                disabled={loading}
              >
                Save edits
              </button>
            )}
          </div>
        </div>
        <textarea
          id="extracted-text"
          className="text-editor__area"
          value={editableText}
          onChange={(e) => {
            setEditableText(e.target.value);
            setTextDirty(true);
            markAudioStale();
          }}
          rows={8}
          aria-label="Editable extracted text"
        />
        <p className="text-editor__hint">
          Fix OCR mistakes, then save edits. Preview the voice or generate full
          audio when you're ready.
        </p>
      </div>

      <div className="generate-audio">
        <button
          type="button"
          className="btn btn-primary generate-audio__btn"
          onClick={handleGenerateAudio}
          disabled={loading || !voice || !editableText.trim()}
        >
          <img src={musicIcon} alt="" aria-hidden="true" />
          Generate audio
        </button>

        {generatingAudio && generateLoadingMessage && (
          <div className="loading-inline generate-audio__loading" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            {generateLoadingMessage}
          </div>
        )}

        {!audioGenerated && !generatingAudio && (
          <p className="generate-audio__hint">
            Creates audio from the full extracted text. Voice preview uses a
            short sample only.
          </p>
        )}
      </div>

      {audioGenerated && !generatingAudio && (
        <div className="audio-player">
          <AudioPlayer
            key={audioKey}
            src={`${getAudioUrl(currentJob.id)}?t=${audioKey}`}
            label="Generated audio"
          />
          <div className="downloads">
            <a
              className="download-link"
              href={getTextDownloadUrl(currentJob.id)}
              download
            >
              <img src={textIcon} alt="" aria-hidden="true" />
              Download text
            </a>
            <a
              className="download-link"
              href={`${getAudioUrl(currentJob.id)}?t=${audioKey}`}
              download="texdio-audio.wav"
            >
              <img src={musicIcon} alt="" aria-hidden="true" />
              Download audio
            </a>
            <a
              className="download-link download-link--primary"
              href={getBundleDownloadUrl(currentJob.id)}
              download="texdio-export.zip"
            >
              Download all
            </a>
          </div>
        </div>
      )}
    </div>
  );
}