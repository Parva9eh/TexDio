import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  translateJob,
  generateSpeech,
  updateJobText,
  listenToText,
  previewVoice,
  pronounceWord,
  createShareLink,
  getAudioUrl,
  getTextDownloadUrl,
  getBundleDownloadUrl,
  getSrtDownloadUrl,
  getEpubDownloadUrl,
  getJobImageUrl,
} from "../api/client.js";
import {
  VOICE_PREVIEW_SRC,
  VOICE_PREVIEW_DEFAULT_LABEL,
  getVoicePreviewLabel,
} from "../config/voicePreview.js";
import { trackEvent } from "../utils/analytics.js";
import musicIcon from "../assets/icons/music-note.svg";
import AudioPlayer from "./AudioPlayer.jsx";
import OcrTextView from "./OcrTextView.jsx";
import CheckmarkBurst from "./CheckmarkBurst.jsx";
import StatusMessage from "./StatusMessage.jsx";
import ExportDownloads from "./ExportDownloads.jsx";

function isEnglishLocale(locale) {
  return locale.toLowerCase().startsWith("en");
}

function countStats(text) {
  const trimmed = text.trim();
  return {
    chars: trimmed.length,
    words: trimmed ? trimmed.split(/\s+/).length : 0,
  };
}

export default function LanguageSelect({
  job,
  regions,
  demoLimits,
  onError,
  statusMessage,
  onClearStatus,
}) {
  const voicePreviewApiEnabled = demoLimits
    ? demoLimits.voicePreviewApi !== false
    : true;
  const wordPronunciationEnabled = demoLimits
    ? demoLimits.wordPronunciation !== false
    : true;
  const maxTextChars = demoLimits?.maxTextChars ?? null;
  const [language, setLanguage] = useState("en-US");
  const [voice, setVoice] = useState("");
  const [currentJob, setCurrentJob] = useState(job);
  const [editableText, setEditableText] = useState(job.text ?? "");
  const [loading, setLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState(null);
  const [generatingAudio, setGeneratingAudio] = useState(false);
  const [audioKey, setAudioKey] = useState(0);
  const [copyLabel, setCopyLabel] = useState("Copy text");
  const [showCopyCheck, setShowCopyCheck] = useState(false);
  const [showAudioCheck, setShowAudioCheck] = useState(false);
  const [showListenCheck, setShowListenCheck] = useState(false);
  const [previewSrc, setPreviewSrc] = useState(VOICE_PREVIEW_SRC);
  const [previewLabel, setPreviewLabel] = useState(VOICE_PREVIEW_DEFAULT_LABEL);
  const [previewBlobUrl, setPreviewBlobUrl] = useState(null);
  const [previewPlayerKey, setPreviewPlayerKey] = useState(0);
  const [listenUrl, setListenUrl] = useState(null);
  const [showListen, setShowListen] = useState(false);
  const [textDirty, setTextDirty] = useState(false);
  const [audioGenerated, setAudioGenerated] = useState(job.audioReady ?? false);
  const [localStatus, setLocalStatus] = useState(null);
  const [showConfidence, setShowConfidence] = useState(
    Boolean(job.ocrWords?.length)
  );
  const [pronouncingWord, setPronouncingWord] = useState(null);
  const [wordAudioUrl, setWordAudioUrl] = useState(null);
  const [shareUrl, setShareUrl] = useState(null);
  const [shareLoading, setShareLoading] = useState(false);
  const generateRef = useRef(null);

  const displayStatus = localStatus ?? statusMessage;
  const stats = useMemo(() => countStats(editableText), [editableText]);

  useEffect(() => {
    setCurrentJob(job);
    setEditableText(job.text ?? "");
    setTextDirty(false);
    setAudioGenerated(job.audioReady ?? false);
    setShowConfidence(Boolean(job.ocrWords?.length));
  }, [job]);

  useEffect(() => {
    if (!displayStatus) return undefined;
    const timer = setTimeout(() => {
      setLocalStatus(null);
      onClearStatus?.();
    }, 4000);
    return () => clearTimeout(timer);
  }, [displayStatus, onClearStatus]);

  useEffect(() => {
    return () => {
      if (listenUrl) URL.revokeObjectURL(listenUrl);
      if (wordAudioUrl) URL.revokeObjectURL(wordAudioUrl);
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    };
  }, [listenUrl, wordAudioUrl, previewBlobUrl]);

  const resetPreviewToBundled = useCallback(() => {
    setPreviewBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPreviewSrc(VOICE_PREVIEW_SRC);
    setPreviewLabel(VOICE_PREVIEW_DEFAULT_LABEL);
    setPreviewPlayerKey((k) => k + 1);
  }, []);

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

  useEffect(() => {
    resetPreviewToBundled();
  }, [language, voice, resetPreviewToBundled]);

  function clearListen() {
    if (listenUrl) URL.revokeObjectURL(listenUrl);
    setListenUrl(null);
    setShowListen(false);
  }

  function markAudioStale() {
    setAudioGenerated(false);
    setCurrentJob((prev) => ({ ...prev, audioReady: false }));
    clearListen();
  }

  async function saveText() {
    if (!textDirty) return currentJob;
    const updated = await updateJobText(currentJob.id, editableText);
    setCurrentJob(updated);
    setTextDirty(false);
    markAudioStale();
    return updated;
  }

  async function prepareJobForSpeech() {
    const savedJob = textDirty ? await saveText() : currentJob;
    if (!isEnglishLocale(language)) {
      const translated = await translateJob(savedJob.id, language);
      setCurrentJob(translated);
      setEditableText(translated.translatedText ?? "");
      return translated;
    }
    return savedJob;
  }

  const handleGenerateAudio = useCallback(async () => {
    onError(null);
    setLoading(true);
    setGeneratingAudio(true);
    const start = performance.now();

    try {
      setLoadingPhase("translate");
      const jobForSpeech = await prepareJobForSpeech();

      setLoadingPhase("speech");
      const result = await generateSpeech(jobForSpeech.id, voice, language);
      const { reusedCache, ...jobData } = result;
      clearListen();
      setCurrentJob(jobData);
      setAudioGenerated(true);
      setAudioKey((k) => k + 1);
      setShowAudioCheck(true);
      setTimeout(() => setShowAudioCheck(false), 2000);
      setLocalStatus(
        reusedCache
          ? "Audio file ready — reused your listen preview."
          : "Audio file ready — play or download below."
      );
      trackEvent("audio_generated", {
        durationMs: Math.round(performance.now() - start),
        reusedCache: Boolean(reusedCache),
      });
    } catch (err) {
      trackEvent("audio_error", { message: err.message });
      onError(err.message, { label: "Try again", action: "retry-speech" });
    } finally {
      setLoading(false);
      setLoadingPhase(null);
      setGeneratingAudio(false);
    }
  }, [currentJob, editableText, language, onError, textDirty, voice]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") {
        onError(null);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        if (
          generateRef.current &&
          !loading &&
          voice &&
          editableText.trim()
        ) {
          e.preventDefault();
          handleGenerateAudio();
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editableText, handleGenerateAudio, loading, onError, voice]);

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
    clearListen();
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
    clearListen();
  }

  async function handlePreviewVoice() {
    if (!voicePreviewApiEnabled || !voice) return;
    onError(null);
    setLoading(true);
    setLoadingPhase("preview");
    try {
      const blob = await previewVoice(currentJob.id, voice, language);
      const url = URL.createObjectURL(blob);
      const langName =
        languages.find((r) => r.locale === language)?.lang ?? language;
      const gender =
        voices.find((r) => r.voice === voice)?.gender ?? "selected voice";
      setPreviewBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setPreviewSrc(url);
      setPreviewLabel(getVoicePreviewLabel(langName, gender));
      setPreviewPlayerKey((k) => k + 1);
      trackEvent("voice_preview_loaded", { language, voice });
    } catch (err) {
      onError(err.message);
    } finally {
      setLoading(false);
      setLoadingPhase(null);
    }
  }

  async function handleListenToText() {
    if (!voice || !editableText.trim()) return;
    onError(null);
    setLoading(true);
    setLoadingPhase("listen");
    try {
      const jobForSpeech = await prepareJobForSpeech();
      const { blob, reused } = await listenToText(jobForSpeech.id, voice, language);
      if (listenUrl) URL.revokeObjectURL(listenUrl);
      setListenUrl(URL.createObjectURL(blob));
      setShowListen(true);
      setAudioGenerated(false);
      setShowListenCheck(true);
      setTimeout(() => setShowListenCheck(false), 2000);
      setLocalStatus(
        reused
          ? "Loaded cached audio for this text and voice."
          : "Full text ready — play below."
      );
      trackEvent("listen_to_text", { reused });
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
      setLocalStatus("Edits saved.");
    } catch (err) {
      onError(err.message);
    } finally {
      setLoading(false);
      setLoadingPhase(null);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(editableText);
      setCopyLabel("Copied!");
      setShowCopyCheck(true);
      setTimeout(() => {
        setCopyLabel("Copy text");
        setShowCopyCheck(false);
      }, 2000);
    } catch {
      onError("Couldn't copy text. Please select and copy manually.");
    }
  }

  async function handleWordClick(word) {
    if (!wordPronunciationEnabled || !voice) return;
    setPronouncingWord(word);
    onError(null);
    try {
      const blob = await pronounceWord(currentJob.id, word, voice, language);
      if (wordAudioUrl) URL.revokeObjectURL(wordAudioUrl);
      const url = URL.createObjectURL(blob);
      setWordAudioUrl(url);
      const audio = new Audio(url);
      audio.onended = () => setPronouncingWord(null);
      await audio.play();
    } catch (err) {
      setPronouncingWord(null);
      onError(err.message);
    }
  }

  async function handleShare() {
    setShareLoading(true);
    onError(null);
    try {
      const result = await createShareLink(currentJob.id);
      const fullUrl = `${window.location.origin}${result.shareUrl}`;
      setShareUrl(fullUrl);
      await navigator.clipboard.writeText(fullUrl);
      setLocalStatus("Share link copied — expires in 24 hours.");
      trackEvent("share_created");
    } catch (err) {
      onError(err.message);
    } finally {
      setShareLoading(false);
    }
  }

  const topLoadingMessage =
    loadingPhase === "translate" && !generatingAudio
      ? "Translating text…"
      : loadingPhase === "preview"
        ? "Loading voice preview…"
        : loadingPhase === "listen"
          ? "Preparing audio for your text…"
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
  const imageSrc = currentJob.hasImage
    ? `${getJobImageUrl(currentJob.id)}?t=${currentJob.updatedAt ?? ""}`
    : null;

  const exportLinks = {
    text: getTextDownloadUrl(currentJob.id),
    audio: `${getAudioUrl(currentJob.id)}?t=${audioKey}`,
    srt: getSrtDownloadUrl(currentJob.id),
    epub: getEpubDownloadUrl(currentJob.id),
    all: getBundleDownloadUrl(currentJob.id),
  };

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
              disabled={loading || !voice || !voicePreviewApiEnabled}
              title={
                !voicePreviewApiEnabled
                  ? "Live voice preview is inactive in the public demo"
                  : undefined
              }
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

      <StatusMessage message={displayStatus} />

      <div className="voice-preview-mini voice-preview-mini--top">
        <p className="voice-preview-mini__label">{previewLabel}</p>
        <AudioPlayer
          key={previewPlayerKey}
          compact
          src={previewSrc}
          label="Voice preview"
        />
      </div>

      <div className={`text-workspace${imageSrc ? " text-workspace--split" : ""}`}>
        {imageSrc && (
          <div className="text-workspace__column text-workspace__image">
            <div className="text-workspace__column-header">
              <p className="text-workspace__column-label">Source image</p>
            </div>
            <div className="text-workspace__column-body text-workspace__image-frame">
              <img src={imageSrc} alt="Uploaded source for OCR" />
            </div>
          </div>
        )}

        <div className="text-workspace__column text-workspace__text">
          <div className="text-workspace__column-header">
            <p className="text-workspace__column-label">Extracted text</p>
            <div className="text-editor__actions">
              {currentJob.ocrWords?.length > 0 && (
                <button
                  type="button"
                  className={`btn btn-secondary btn--compact${showConfidence ? " active" : ""}`}
                  onClick={() => setShowConfidence((v) => !v)}
                >
                  {showConfidence ? "Hide confidence" : "Show confidence"}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn--compact"
                onClick={handleCopy}
                disabled={!editableText}
              >
                {copyLabel}
                <CheckmarkBurst show={showCopyCheck} />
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

          <div className="text-workspace__column-body text-workspace__text-body">
            {showConfidence && currentJob.ocrWords?.length > 0 ? (
              <div className="ocr-confidence-panel ocr-confidence-panel--fill">
                <OcrTextView
                  text={editableText}
                  ocrWords={currentJob.ocrWords}
                  onWordClick={handleWordClick}
                  wordPronunciationInactive={!wordPronunciationEnabled}
                  pronouncingWord={pronouncingWord}
                />
                <p className="ocr-confidence-panel__hint">
                  Underlined words may need review.
                  {wordPronunciationEnabled
                    ? " Tap a word to hear it."
                    : " Word tap is inactive in this demo."}
                </p>
              </div>
            ) : (
              <textarea
                id="extracted-text"
                className="text-editor__area text-editor__area--fill"
                value={editableText}
                onChange={(e) => {
                  setEditableText(e.target.value);
                  setTextDirty(true);
                  markAudioStale();
                }}
                aria-label="Editable extracted text"
              />
            )}
          </div>

          <p className="text-stats" aria-live="polite">
            {stats.words} words · {stats.chars} characters
            {maxTextChars ? ` · ${maxTextChars.toLocaleString()} max` : ""}
          </p>
          <p className="text-editor__hint">
            Fix OCR mistakes, then save edits. Listen before generating a file.
            <span className="text-editor__shortcut">
              {" "}
              <kbd>Ctrl</kbd>+<kbd>Enter</kbd> to generate.
            </span>
          </p>
        </div>
      </div>

      <div className="generate-audio">
        <div className="generate-audio__actions">
          <button
            type="button"
            className="btn btn-secondary generate-audio__listen"
            onClick={handleListenToText}
            disabled={loading || !voice || !editableText.trim()}
          >
            Listen to text
            <CheckmarkBurst show={showListenCheck} />
          </button>
          <button
            ref={generateRef}
            type="button"
            className="btn btn-primary generate-audio__btn"
            onClick={handleGenerateAudio}
            disabled={loading || !voice || !editableText.trim()}
          >
            <img src={musicIcon} alt="" aria-hidden="true" />
            Generate audio file
            <CheckmarkBurst show={showAudioCheck} />
          </button>
        </div>

        {generatingAudio && generateLoadingMessage && (
          <div className="loading-inline generate-audio__loading" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            {generateLoadingMessage}
          </div>
        )}

        {!audioGenerated && !generatingAudio && !showListen && (
          <p className="generate-audio__hint">
            Listen plays your full text in the browser. If you generate with the
            same text and voice, TexDio reuses that audio — no second synthesis
            call.
            {voicePreviewApiEnabled
              ? " The player above uses a bundled sample until you click Preview voice for your selected language and voice."
              : " The player above uses a bundled sample — Preview voice is inactive in this demo."}
          </p>
        )}

        {showListen && listenUrl && !audioGenerated && (
          <div className="playback-panel playback-panel--listen">
            <p className="playback-panel__label">
              Full text playback (not saved)
              <CheckmarkBurst show={showListenCheck} />
            </p>
            <AudioPlayer src={listenUrl} label="Listen to full text" />
          </div>
        )}

        {audioGenerated && !generatingAudio && (
          <div className="playback-panel playback-panel--generated">
            <p className="playback-panel__label">
              Generated audio file
              <CheckmarkBurst show={showAudioCheck} />
            </p>
            <AudioPlayer
              key={audioKey}
              src={`${getAudioUrl(currentJob.id)}?t=${audioKey}`}
              label="Generated audio"
            />
            <ExportDownloads links={exportLinks} />
            <div className="share-row">
              <button
                type="button"
                className="btn btn-secondary btn--compact"
                onClick={handleShare}
                disabled={shareLoading}
              >
                {shareLoading ? "Creating link…" : "Copy share link"}
              </button>
              {shareUrl && (
                <span className="share-row__url" title={shareUrl}>
                  <CheckmarkBurst show /> Link copied (24h)
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}