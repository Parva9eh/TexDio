/**
 * OCR and pasted text often contain line breaks mid-sentence.
 * Azure TTS treats newlines as pauses, so flatten them for smoother speech.
 */
export function prepareTextForSpeech(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
