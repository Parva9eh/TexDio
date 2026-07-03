const OCR_CODE_MESSAGES = {
  InvalidImage:
    "We couldn't read that image. Please use a clear JPEG, PNG, BMP, TIFF, or PDF file that isn't corrupted or password-protected.",
  InvalidImageUrl:
    "That link doesn't point to a supported image. Use a direct link to a JPEG, PNG, BMP, TIFF, or PDF file.",
  InvalidImageFormat:
    "That file type isn't supported. Please use JPEG, PNG, BMP, TIFF, or PDF.",
  InvalidImageSize:
    "That image is too large. Please try a smaller file.",
  NotSupportedImage:
    "We couldn't read that image. Please try a different file in JPEG, PNG, BMP, TIFF, or PDF format.",
  InvalidContentLength:
    "That image is too large. Please try a smaller file.",
  BadArgument:
    "We couldn't process that image. Please check the file and try again.",
};

const TRANSLATE_CODE_MESSAGES = {
  InvalidRequest:
    "We couldn't translate the text. Please try again or choose a different language.",
  TooManyRequests:
    "We're receiving too many requests right now. Please wait a moment and try again.",
};

const TTS_CODE_MESSAGES = {
  InvalidRequest:
    "We couldn't create the audio. Please try again or choose a different voice.",
};

export const PublicMessages = {
  NO_FILE: "Please choose an image to upload.",
  INVALID_URL: "Please enter a valid image link.",
  NO_TEXT_IN_IMAGE:
    "We couldn't find any text in that image. Try a clearer photo with readable text.",
  OCR_FAILED: "We couldn't extract text from the image. Please try again.",
  OCR_TIMEOUT:
    "Reading the image took too long. Please try again with a smaller or clearer image.",
  OCR_UNAVAILABLE:
    "Text recognition is temporarily unavailable. Please try again later.",
  TRANSLATION_FAILED:
    "We couldn't translate the text right now. Please try again.",
  TRANSLATION_UNAVAILABLE:
    "Translation is temporarily unavailable. Please try again later.",
  SPEECH_FAILED: "We couldn't create the audio. Please try again.",
  SPEECH_UNAVAILABLE:
    "Audio playback is temporarily unavailable. Please try again later.",
  JOB_NOT_FOUND: "This session wasn't found. Please start over.",
  JOB_NOT_READY: "Your image is still being processed. Please wait a moment.",
  JOB_NOT_READY_TRANSLATE:
    "Please wait until the text is ready before translating.",
  JOB_NOT_READY_SPEECH:
    "Please wait until the text is ready before generating audio.",
  LANGUAGE_REQUIRED: "Please choose a language.",
  VOICE_REQUIRED: "Please choose a voice.",
  AUDIO_NOT_READY: "Audio isn't ready yet. Please generate it first.",
  AUDIO_NOT_FOUND: "We couldn't find the audio file. Please generate it again.",
  TEXT_NOT_AVAILABLE: "Text isn't available yet. Please upload an image first.",
  GENERIC: "Something went wrong. Please try again.",
  GENERIC_RETRY:
    "Something went wrong on our end. Please try again in a moment.",
};

function parseAzureError(body) {
  if (!body) return null;

  try {
    const parsed = JSON.parse(body);
    return parsed?.error ?? parsed;
  } catch {
    return null;
  }
}

function firstMatchingMessage(codeList, messageMap) {
  for (const code of codeList) {
    if (messageMap[code]) {
      return messageMap[code];
    }
  }
  return null;
}

function collectAzureCodes(azureError) {
  if (!azureError) return [];

  const codes = [azureError.code, azureError.innererror?.code].filter(Boolean);
  const message = azureError.message ?? "";

  if (/file format is not supported|couldn't be parsed/i.test(message)) {
    codes.unshift("InvalidImage");
  }

  if (/url/i.test(message) && /invalid|not supported|could not/i.test(message)) {
    codes.unshift("InvalidImageUrl");
  }

  if (/too large|size limit|content length/i.test(message)) {
    codes.unshift("InvalidImageSize");
  }

  return codes;
}

export function mapOcrError(status, body) {
  const azure = parseAzureError(body);
  const codes = collectAzureCodes(azure);
  const mapped = firstMatchingMessage(codes, OCR_CODE_MESSAGES);

  if (mapped) return mapped;

  if (status === 400) {
    return OCR_CODE_MESSAGES.InvalidImage;
  }

  if (status === 404) {
    return "We couldn't reach that image. Check the link and try again.";
  }

  if (status === 413) {
    return OCR_CODE_MESSAGES.InvalidImageSize;
  }

  if (status === 429) {
    return PublicMessages.GENERIC_RETRY;
  }

  if (status >= 500) {
    return PublicMessages.OCR_UNAVAILABLE;
  }

  return PublicMessages.OCR_FAILED;
}

export function mapTranslateError(status, body) {
  const azure = parseAzureError(body);
  const code = azure?.error?.code ?? azure?.code;

  if (code && TRANSLATE_CODE_MESSAGES[code]) {
    return TRANSLATE_CODE_MESSAGES[code];
  }

  if (status === 429) {
    return PublicMessages.GENERIC_RETRY;
  }

  if (status >= 500) {
    return PublicMessages.TRANSLATION_UNAVAILABLE;
  }

  return PublicMessages.TRANSLATION_FAILED;
}

export function mapTtsError(status, _body) {
  if (status === 429) {
    return PublicMessages.GENERIC_RETRY;
  }

  if (status >= 500) {
    return PublicMessages.SPEECH_UNAVAILABLE;
  }

  return PublicMessages.SPEECH_FAILED;
}

export function mapServiceConfigError(service) {
  switch (service) {
    case "vision":
      return PublicMessages.OCR_UNAVAILABLE;
    case "translator":
      return PublicMessages.TRANSLATION_UNAVAILABLE;
    case "speech":
      return PublicMessages.SPEECH_UNAVAILABLE;
    default:
      return PublicMessages.GENERIC_RETRY;
  }
}