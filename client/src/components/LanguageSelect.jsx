import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  translateJob,
  generateSpeech,
  getAudioUrl,
  getTextDownloadUrl,
} from "../api/client.js";
import textIcon from "../assets/icons/text.svg";
import musicIcon from "../assets/icons/music-note.svg";

export default function LanguageSelect({ job, regions, onError }) {
  const [language, setLanguage] = useState("en-US");
  const [voice, setVoice] = useState("");
  const [currentJob, setCurrentJob] = useState(job);
  const [loading, setLoading] = useState(false);
  const [audioKey, setAudioKey] = useState(0);
  const initialSpeechDone = useRef(false);

  useEffect(() => {
    setCurrentJob(job);
  }, [job]);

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

  const runSpeech = useCallback(
    async (jobId, selectedVoice, selectedLanguage) => {
      setLoading(true);
      onError(null);
      try {
        const updated = await generateSpeech(
          jobId,
          selectedVoice,
          selectedLanguage
        );
        setCurrentJob(updated);
        setAudioKey((k) => k + 1);
      } catch (err) {
        onError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [onError]
  );

  useEffect(() => {
    if (!job?.id || !voice || initialSpeechDone.current) return;
    initialSpeechDone.current = true;
    runSpeech(job.id, voice, language);
  }, [job?.id, voice, language, runSpeech]);

  async function handleLanguageChange(e) {
    const newLang = e.target.value;
    setLanguage(newLang);
    onError(null);
    setLoading(true);

    try {
      if (newLang !== "en-US") {
        const updated = await translateJob(currentJob.id, newLang);
        setCurrentJob(updated);
      } else {
        setCurrentJob((prev) => ({
          ...prev,
          translatedText: null,
          targetLanguage: null,
          audioReady: false,
        }));
      }

      const activeVoice =
        regions.find((r) => r.locale === newLang)?.voice ?? voice;
      await runSpeech(currentJob.id, activeVoice, newLang);
    } catch (err) {
      onError(err.message);
      setLoading(false);
    }
  }

  async function handleVoiceChange(e) {
    const newVoice = e.target.value;
    setVoice(newVoice);
    await runSpeech(currentJob.id, newVoice, language);
  }

  const displayText = currentJob.translatedText ?? currentJob.text;

  return (
    <div>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="language-select">Language</label>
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
        </div>
      </div>

      {loading && (
        <div className="loading" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          Processing…
        </div>
      )}

      {displayText && (
        <div className="text-result" aria-label="Extracted text">
          {displayText}
        </div>
      )}

      {currentJob.audioReady && !loading && (
        <div className="audio-player">
          <audio
            key={audioKey}
            controls
            src={`${getAudioUrl(currentJob.id)}?t=${audioKey}`}
            aria-label="Generated audio"
          >
            Your browser does not support audio playback.
          </audio>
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
          </div>
        </div>
      )}
    </div>
  );
}