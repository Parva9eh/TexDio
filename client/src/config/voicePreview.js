export const VOICE_PREVIEW_SRC = "/samples/voice-preview-en-female.wav";

export const VOICE_PREVIEW_DEFAULT_LABEL =
  "Voice sample (English, female) — default preview";

export function getVoicePreviewLabel(languageName, gender) {
  return `Voice preview — ${languageName}, ${gender}`;
}