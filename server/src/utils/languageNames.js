const LANGUAGE_NAMES = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  zh: "Chinese",
  ja: "Japanese",
  ko: "Korean",
  ar: "Arabic",
  fa: "Persian",
  ru: "Russian",
  nl: "Dutch",
  pl: "Polish",
  tr: "Turkish",
  hi: "Hindi",
};

export function getLanguageDisplayName(code) {
  if (!code) return null;
  const normalized = code.toLowerCase().split("-")[0];
  return LANGUAGE_NAMES[normalized] ?? code;
}