/**
 * Azure Speech output formats.
 * MP3 is much smaller than WAV for downloads; WAV remains available via env.
 *
 * @see https://learn.microsoft.com/azure/ai-services/speech-service/rest-text-to-speech
 */

export type AudioFormatId = "mp3" | "wav";

export type AudioFormat = {
  azure: string;
  ext: string;
  mime: string;
  filename: string;
};

const FORMATS: Record<AudioFormatId, AudioFormat> = {
  mp3: {
    azure: "audio-16khz-32kbitrate-mono-mp3",
    ext: "mp3",
    mime: "audio/mpeg",
    filename: "texdio-audio.mp3",
  },
  wav: {
    azure: "riff-16khz-16bit-mono-pcm",
    ext: "wav",
    mime: "audio/wav",
    filename: "texdio-audio.wav",
  },
};

function normalizeFormat(raw?: string | null): AudioFormatId {
  const value = (raw ?? process.env.TTS_AUDIO_FORMAT ?? "mp3")
    .toString()
    .toLowerCase()
    .trim();
  return value === "wav" ? "wav" : "mp3";
}

export function getAudioFormat(): AudioFormat {
  return FORMATS[normalizeFormat()];
}

export function getAudioFileName(): string {
  const { ext } = getAudioFormat();
  return `audio.${ext}`;
}
