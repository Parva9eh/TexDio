import { useReducer, useEffect, useMemo, useRef, useCallback } from "react";
import {
  translateJob,
  generateSpeech,
  updateJobText,
  listenToText,
  previewVoice,
  pronounceWord,
  createShareLink,
} from "../api/client.js";
import {
  VOICE_PREVIEW_SRC,
  VOICE_PREVIEW_DEFAULT_LABEL,
  getVoicePreviewLabel,
} from "../config/voicePreview.js";
import { trackEvent } from "../utils/analytics.js";
import { outputLocaleForJob } from "../utils/localeFromDetected.js";
import { useJobMediaLinks } from "./useJobMediaLinks.js";

export const Phase = {
  IDLE: "idle",
  SAVING: "saving",
  TRANSLATING: "translating",
  PREVIEW: "preview",
  LISTEN: "listen",
  SPEECH: "speech",
};

const PHASE_STATUS_LABEL = {
  [Phase.TRANSLATING]: "Translating text…",
  [Phase.PREVIEW]: "Loading voice preview…",
  [Phase.LISTEN]: "Preparing audio for your text…",
  [Phase.SAVING]: "Saving your edits…",
  [Phase.SPEECH]: "Generating audio…",
};

function languagePrimary(code) {
  return (code || "").toLowerCase().split("-")[0];
}

/** True when output locale is the same language as OCR/detection (no translation needed). */
function isSourceLanguage(locale, detectedLanguage) {
  const target = languagePrimary(locale);
  if (!target) return false;
  const detected = languagePrimary(detectedLanguage);
  if (detected) return detected === target;
  // No detection: treat English as the default source language
  return target === "en";
}

function countStats(text) {
  const trimmed = text.trim();
  return {
    chars: trimmed.length,
    words: trimmed ? trimmed.split(/\s+/).length : 0,
  };
}

function revokeIfBlob(url) {
  if (url && String(url).startsWith("blob:")) URL.revokeObjectURL(url);
}

/** Locales known at first paint (regions may still be loading). */
const BOOTSTRAP_LOCALES = [
  "en-US",
  "en-CA",
  "es-ES",
  "fr-FR",
  "de-DE",
  "it-IT",
  "pt-BR",
  "zh-CN",
  "ja-JP",
  "ko-KR",
  "ar-SA",
  "fa-IR",
];

function initFromJob(job) {
  return {
    job,
    // Match output language to OCR/translate detection (not always English)
    language: outputLocaleForJob(job, BOOTSTRAP_LOCALES),
    voice: "",
    editableText: job?.text ?? "",
    textDirty: false,
    phase: Phase.IDLE,
    audioKey: 0,
    audioGenerated: Boolean(job?.audioReady),
    showConfidence: Boolean(job?.ocrWords?.length),
    copyLabel: "Copy text",
    showCopyCheck: false,
    showAudioCheck: false,
    showListenCheck: false,
    previewSrc: VOICE_PREVIEW_SRC,
    previewLabel: VOICE_PREVIEW_DEFAULT_LABEL,
    previewBlobUrl: null,
    previewPlayerKey: 0,
    listenUrl: null,
    showListen: false,
    localStatus: null,
    pronouncingWord: null,
    wordAudioUrl: null,
    shareUrl: null,
    shareLoading: false,
  };
}

function clearListenFields(state) {
  revokeIfBlob(state.listenUrl);
  return { listenUrl: null, showListen: false };
}

function reducer(state, action) {
  switch (action.type) {
    case "SYNC_JOB": {
      const jobChanged = state.job?.id !== action.job?.id;
      const next = {
        ...state,
        job: action.job,
        editableText: action.job.text ?? "",
        textDirty: false,
        audioGenerated: Boolean(action.job.audioReady),
        showConfidence: Boolean(action.job.ocrWords?.length),
      };
      // New job → set output language from detection (keep manual choice on same job)
      if (jobChanged && action.language) {
        next.language = action.language;
        next.voice = "";
      }
      return next;
    }

    case "SET_JOB":
      return { ...state, job: action.job };

    case "SET_LANGUAGE":
      return { ...state, language: action.language };

    case "SET_VOICE":
      return { ...state, voice: action.voice };

    case "SET_TEXT":
      return {
        ...state,
        editableText: action.text,
        textDirty: true,
        audioGenerated: false,
        job: state.job ? { ...state.job, audioReady: false } : state.job,
        ...clearListenFields(state),
      };

    case "MARK_SAVED":
      return {
        ...state,
        job: action.job,
        textDirty: false,
        audioGenerated: false,
      };

    case "APPLY_TRANSLATION":
      return {
        ...state,
        job: action.job,
        editableText: action.text,
        textDirty: false,
        audioGenerated: false,
        ...clearListenFields(state),
      };

    /** Restore original job text (output language matches detected source). */
    case "SOURCE_RESET":
      return {
        ...state,
        job: {
          ...state.job,
          translatedText: null,
          targetLanguage: null,
          audioReady: false,
        },
        editableText: action.text,
        textDirty: false,
        audioGenerated: false,
        ...clearListenFields(state),
      };

    case "SET_PHASE":
      return { ...state, phase: action.phase };

    case "SET_LOCAL_STATUS":
      return { ...state, localStatus: action.message };

    case "CLEAR_LISTEN":
      return { ...state, ...clearListenFields(state) };

    case "RESET_PREVIEW": {
      revokeIfBlob(state.previewBlobUrl);
      return {
        ...state,
        previewBlobUrl: null,
        previewSrc: VOICE_PREVIEW_SRC,
        previewLabel: VOICE_PREVIEW_DEFAULT_LABEL,
        previewPlayerKey: state.previewPlayerKey + 1,
      };
    }

    case "SET_PREVIEW": {
      revokeIfBlob(state.previewBlobUrl);
      return {
        ...state,
        previewBlobUrl: action.url,
        previewSrc: action.url,
        previewLabel: action.label,
        previewPlayerKey: state.previewPlayerKey + 1,
      };
    }

    case "SET_LISTEN": {
      revokeIfBlob(state.listenUrl);
      return {
        ...state,
        listenUrl: action.url,
        showListen: true,
        audioGenerated: false,
        showListenCheck: true,
      };
    }

    case "AUDIO_READY":
      return {
        ...state,
        job: action.job,
        audioGenerated: true,
        audioKey: state.audioKey + 1,
        showAudioCheck: true,
        ...clearListenFields(state),
      };

    case "TOGGLE_CONFIDENCE":
      return { ...state, showConfidence: !state.showConfidence };

    case "COPY_FEEDBACK":
      return {
        ...state,
        copyLabel: action.label,
        showCopyCheck: action.showCheck,
      };

    case "CLEAR_AUDIO_CHECK":
      return { ...state, showAudioCheck: false };

    case "CLEAR_LISTEN_CHECK":
      return { ...state, showListenCheck: false };

    case "SET_PRONOUNCING":
      return { ...state, pronouncingWord: action.word };

    case "SET_WORD_AUDIO": {
      revokeIfBlob(state.wordAudioUrl);
      return { ...state, wordAudioUrl: action.url };
    }

    case "SHARE_START":
      return { ...state, shareLoading: true };

    case "SHARE_DONE":
      return {
        ...state,
        shareLoading: false,
        shareUrl: action.url !== undefined ? action.url : state.shareUrl,
      };

    default:
      return state;
  }
}

export function useJobWorkspace({
  job: initialJob,
  regions,
  demoLimits,
  onError,
  statusMessage,
  onClearStatus,
}) {
  const [state, dispatch] = useReducer(reducer, initialJob, initFromJob);
  const generateRef = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const { imageSrc, exportLinks } = useJobMediaLinks(state.job, {
    audioKey: state.audioKey,
  });

  const voicePreviewApiEnabled = demoLimits
    ? demoLimits.voicePreviewApi !== false
    : true;
  const wordPronunciationEnabled = demoLimits
    ? demoLimits.wordPronunciation !== false
    : true;
  const maxTextChars = demoLimits?.maxTextChars ?? null;

  const loading = state.phase !== Phase.IDLE;
  const isGeneratingFile = state.phase === Phase.SPEECH;

  const languages = useMemo(() => {
    const seen = new Set();
    return regions.filter((r) => {
      if (seen.has(r.locale)) return false;
      seen.add(r.locale);
      return true;
    });
  }, [regions]);

  const localeOptions = useMemo(
    () =>
      languages.length > 0
        ? languages.map((r) => r.locale)
        : BOOTSTRAP_LOCALES,
    [languages]
  );

  // Sync job fields; when the job id changes, also set output language from detection
  useEffect(() => {
    if (!initialJob) return;
    dispatch({
      type: "SYNC_JOB",
      job: initialJob,
      language: outputLocaleForJob(initialJob, localeOptions),
    });
  }, [initialJob, localeOptions]);

  const displayStatus = state.localStatus ?? statusMessage;
  const stats = useMemo(
    () => countStats(state.editableText),
    [state.editableText]
  );

  useEffect(() => {
    if (!displayStatus) return undefined;
    const timer = setTimeout(() => {
      dispatch({ type: "SET_LOCAL_STATUS", message: null });
      onClearStatus?.();
    }, 4000);
    return () => clearTimeout(timer);
  }, [displayStatus, onClearStatus]);

  useEffect(() => {
    return () => {
      revokeIfBlob(stateRef.current.listenUrl);
      revokeIfBlob(stateRef.current.wordAudioUrl);
      revokeIfBlob(stateRef.current.previewBlobUrl);
    };
  }, []);

  const voices = useMemo(
    () => regions.filter((r) => r.locale === state.language),
    [regions, state.language]
  );

  useEffect(() => {
    if (voices.length > 0 && !voices.find((v) => v.voice === state.voice)) {
      dispatch({ type: "SET_VOICE", voice: voices[0].voice });
    }
  }, [voices, state.voice]);

  useEffect(() => {
    dispatch({ type: "RESET_PREVIEW" });
  }, [state.language, state.voice]);

  const saveTextIfDirty = useCallback(async () => {
    const s = stateRef.current;
    if (!s.textDirty) return s.job;
    const updated = await updateJobText(s.job.id, s.editableText);
    dispatch({ type: "MARK_SAVED", job: updated });
    dispatch({ type: "CLEAR_LISTEN" });
    return updated;
  }, []);

  const handleGenerateAudio = useCallback(async () => {
    onError(null);
    const start = performance.now();

    try {
      if (stateRef.current.textDirty) {
        dispatch({ type: "SET_PHASE", phase: Phase.SAVING });
        await saveTextIfDirty();
      }

      dispatch({ type: "SET_PHASE", phase: Phase.SPEECH });
      const current = stateRef.current;
      // Server owns translation for the requested speech language
      const result = await generateSpeech(
        current.job.id,
        current.voice,
        current.language
      );
      const { reusedCache, ...jobData } = result;
      dispatch({ type: "AUDIO_READY", job: jobData });
      dispatch({
        type: "SET_LOCAL_STATUS",
        message: reusedCache
          ? "Audio file ready — reused your listen preview."
          : "Audio file ready — play or download below.",
      });
      setTimeout(() => dispatch({ type: "CLEAR_AUDIO_CHECK" }), 2000);
      trackEvent("audio_generated", {
        durationMs: Math.round(performance.now() - start),
        reusedCache: Boolean(reusedCache),
      });
    } catch (err) {
      trackEvent("audio_error", { message: err.message });
      onError(err.message, { label: "Try again", action: "retry-speech" });
    } finally {
      dispatch({ type: "SET_PHASE", phase: Phase.IDLE });
    }
  }, [onError, saveTextIfDirty]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") onError(null);
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        const s = stateRef.current;
        if (
          generateRef.current &&
          s.phase === Phase.IDLE &&
          s.voice &&
          s.editableText.trim()
        ) {
          e.preventDefault();
          handleGenerateAudio();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleGenerateAudio, onError]);

  async function onLanguageChange(e) {
    const newLang = e.target.value;
    dispatch({ type: "SET_LANGUAGE", language: newLang });
    dispatch({ type: "CLEAR_LISTEN" });
    onError(null);
    dispatch({ type: "SET_PHASE", phase: Phase.TRANSLATING });

    try {
      const savedJob = await saveTextIfDirty();

      // Output matches detected source (e.g. French OCR + French) → show original.
      // Any other target — including English from French — must translate.
      if (isSourceLanguage(newLang, savedJob.detectedLanguage)) {
        dispatch({
          type: "SOURCE_RESET",
          text: savedJob.text ?? "",
        });
      } else {
        const updated = await translateJob(savedJob.id, newLang);
        dispatch({
          type: "APPLY_TRANSLATION",
          job: updated,
          text: updated.translatedText ?? "",
        });
      }
    } catch (err) {
      onError(err.message);
    } finally {
      dispatch({ type: "SET_PHASE", phase: Phase.IDLE });
    }
  }

  function handleVoiceChange(e) {
    dispatch({ type: "SET_VOICE", voice: e.target.value });
    dispatch({ type: "CLEAR_LISTEN" });
  }

  async function handlePreviewVoice() {
    if (!voicePreviewApiEnabled || !state.voice) return;
    onError(null);
    dispatch({ type: "SET_PHASE", phase: Phase.PREVIEW });
    try {
      const blob = await previewVoice(
        state.job.id,
        state.voice,
        state.language
      );
      const url = URL.createObjectURL(blob);
      const langName =
        languages.find((r) => r.locale === state.language)?.lang ??
        state.language;
      const gender =
        voices.find((r) => r.voice === state.voice)?.gender ??
        "selected voice";
      dispatch({
        type: "SET_PREVIEW",
        url,
        label: getVoicePreviewLabel(langName, gender),
      });
      trackEvent("voice_preview_loaded", {
        language: state.language,
        voice: state.voice,
      });
    } catch (err) {
      onError(err.message);
    } finally {
      dispatch({ type: "SET_PHASE", phase: Phase.IDLE });
    }
  }

  async function handleListenToText() {
    if (!state.voice || !state.editableText.trim()) return;
    onError(null);
    try {
      if (stateRef.current.textDirty) {
        dispatch({ type: "SET_PHASE", phase: Phase.SAVING });
        await saveTextIfDirty();
      }
      dispatch({ type: "SET_PHASE", phase: Phase.LISTEN });
      const current = stateRef.current;
      const { blob, reused } = await listenToText(
        current.job.id,
        current.voice,
        current.language
      );
      dispatch({ type: "SET_LISTEN", url: URL.createObjectURL(blob) });
      setTimeout(() => dispatch({ type: "CLEAR_LISTEN_CHECK" }), 2000);
      dispatch({
        type: "SET_LOCAL_STATUS",
        message: reused
          ? "Loaded cached audio for this text and voice."
          : "Full text ready — play below.",
      });
      trackEvent("listen_to_text", { reused });
    } catch (err) {
      onError(err.message);
    } finally {
      dispatch({ type: "SET_PHASE", phase: Phase.IDLE });
    }
  }

  async function handleApplyText() {
    onError(null);
    dispatch({ type: "SET_PHASE", phase: Phase.SAVING });
    try {
      const savedJob = await saveTextIfDirty();
      // Re-translate when output language differs from the source text language
      if (!isSourceLanguage(state.language, savedJob.detectedLanguage)) {
        dispatch({ type: "SET_PHASE", phase: Phase.TRANSLATING });
        const updated = await translateJob(savedJob.id, state.language);
        dispatch({
          type: "APPLY_TRANSLATION",
          job: updated,
          text: updated.translatedText ?? "",
        });
      }
      dispatch({ type: "SET_LOCAL_STATUS", message: "Edits saved." });
    } catch (err) {
      onError(err.message);
    } finally {
      dispatch({ type: "SET_PHASE", phase: Phase.IDLE });
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(state.editableText);
      dispatch({ type: "COPY_FEEDBACK", label: "Copied!", showCheck: true });
      setTimeout(() => {
        dispatch({
          type: "COPY_FEEDBACK",
          label: "Copy text",
          showCheck: false,
        });
      }, 2000);
    } catch {
      onError("Couldn't copy text. Please select and copy manually.");
    }
  }

  async function handleWordClick(word) {
    if (!wordPronunciationEnabled || !state.voice) return;
    dispatch({ type: "SET_PRONOUNCING", word });
    onError(null);
    try {
      const blob = await pronounceWord(
        state.job.id,
        word,
        state.voice,
        state.language
      );
      const url = URL.createObjectURL(blob);
      dispatch({ type: "SET_WORD_AUDIO", url });
      const audio = new Audio(url);
      audio.onended = () => dispatch({ type: "SET_PRONOUNCING", word: null });
      await audio.play();
    } catch (err) {
      dispatch({ type: "SET_PRONOUNCING", word: null });
      onError(err.message);
    }
  }

  async function handleShare() {
    dispatch({ type: "SHARE_START" });
    onError(null);
    try {
      const result = await createShareLink(state.job.id);
      const fullUrl = `${window.location.origin}${result.shareUrl}`;
      dispatch({ type: "SHARE_DONE", url: fullUrl });
      await navigator.clipboard.writeText(fullUrl);
      dispatch({
        type: "SET_LOCAL_STATUS",
        message: "Share link copied — expires in 24 hours.",
      });
      trackEvent("share_created");
    } catch (err) {
      onError(err.message);
      dispatch({ type: "SHARE_DONE", url: state.shareUrl });
    }
  }

  const topLoadingMessage =
    !isGeneratingFile && state.phase !== Phase.IDLE
      ? (PHASE_STATUS_LABEL[state.phase] ?? null)
      : null;

  const generateLoadingMessage = isGeneratingFile
    ? PHASE_STATUS_LABEL[Phase.SPEECH]
    : null;

  const languageHint = state.job.detectedLanguageName
    ? `Detected language: ${state.job.detectedLanguageName} — output language set to match`
    : state.job.sourceType === "paste"
      ? "Text added manually — language detection may be limited."
      : "Language detection unavailable for this image.";

  return {
    state,
    dispatch,
    generateRef,
    languages,
    voices,
    stats,
    displayStatus,
    loading,
    isGeneratingFile,
    voicePreviewApiEnabled,
    wordPronunciationEnabled,
    maxTextChars,
    languageHint,
    imageSrc,
    exportLinks,
    topLoadingMessage,
    generateLoadingMessage,
    showTopLoading: loading && !isGeneratingFile && Boolean(topLoadingMessage),
    handlers: {
      onLanguageChange,
      handleVoiceChange,
      handlePreviewVoice,
      handleListenToText,
      handleGenerateAudio,
      handleApplyText,
      handleCopy,
      handleWordClick,
      handleShare,
      onTextChange: (text) => dispatch({ type: "SET_TEXT", text }),
      toggleConfidence: () => dispatch({ type: "TOGGLE_CONFIDENCE" }),
    },
  };
}
