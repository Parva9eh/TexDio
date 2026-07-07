function readBool(name, fallback = false) {
  const value = process.env[name];
  if (value === undefined) return fallback;
  return value === "1" || value.toLowerCase() === "true";
}

function readInt(name, fallback) {
  const parsed = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const demoConfig = {
  enabled: readBool("DEMO_MODE", false),
  maxTextChars: readInt("DEMO_MAX_TEXT_CHARS", 3000),
  maxOcrPerHour: readInt("DEMO_MAX_OCR_PER_HOUR", 10),
  maxTtsPerHour: readInt("DEMO_MAX_TTS_PER_HOUR", 15),
  maxTranslatePerHour: readInt("DEMO_MAX_TRANSLATE_PER_HOUR", 25),
  maxRequestsPerHour: readInt("DEMO_MAX_REQUESTS_PER_HOUR", 120),
  disableUrlUpload: readBool("DEMO_DISABLE_URL_UPLOAD", true),
  disableWordTts: readBool("DEMO_DISABLE_WORD_TTS", true),
  disableVoicePreviewApi: readBool("DEMO_DISABLE_VOICE_PREVIEW_API", true),
  jobTtlHours: readInt("DEMO_JOB_TTL_HOURS", 24),
  maxStoredJobs: readInt("DEMO_MAX_STORED_JOBS", 300),
};

export function getPublicDemoInfo() {
  if (!demoConfig.enabled) return { demoMode: false };
  return {
    demoMode: true,
    limits: {
      maxTextChars: demoConfig.maxTextChars,
      urlUpload: !demoConfig.disableUrlUpload,
      wordPronunciation: !demoConfig.disableWordTts,
      voicePreviewApi: !demoConfig.disableVoicePreviewApi,
    },
  };
}