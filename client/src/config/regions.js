/** Bundled voice catalog so first paint does not wait on GET /api/regions. */
export const FALLBACK_REGIONS = [
  { locale: "en-US", lang: "English (US)", gender: "Female", voice: "en-US-JennyNeural" },
  { locale: "en-US", lang: "English (US)", gender: "Male", voice: "en-US-GuyNeural" },
  { locale: "en-CA", lang: "English (Canada)", gender: "Female", voice: "en-CA-ClaraNeural" },
  { locale: "en-CA", lang: "English (Canada)", gender: "Male", voice: "en-CA-LiamNeural" },
  { locale: "es-ES", lang: "Spanish (Spain)", gender: "Female", voice: "es-ES-ElviraNeural" },
  { locale: "es-ES", lang: "Spanish (Spain)", gender: "Male", voice: "es-ES-AlvaroNeural" },
  { locale: "fr-FR", lang: "French (France)", gender: "Female", voice: "fr-FR-DeniseNeural" },
  { locale: "fr-FR", lang: "French (France)", gender: "Male", voice: "fr-FR-HenriNeural" },
  { locale: "de-DE", lang: "German", gender: "Female", voice: "de-DE-KatjaNeural" },
  { locale: "de-DE", lang: "German", gender: "Male", voice: "de-DE-ConradNeural" },
  { locale: "it-IT", lang: "Italian", gender: "Female", voice: "it-IT-ElsaNeural" },
  { locale: "it-IT", lang: "Italian", gender: "Male", voice: "it-IT-DiegoNeural" },
  { locale: "pt-BR", lang: "Portuguese (Brazil)", gender: "Female", voice: "pt-BR-FranciscaNeural" },
  { locale: "pt-BR", lang: "Portuguese (Brazil)", gender: "Male", voice: "pt-BR-AntonioNeural" },
  { locale: "zh-CN", lang: "Chinese (Mandarin)", gender: "Female", voice: "zh-CN-XiaoxiaoNeural" },
  { locale: "zh-CN", lang: "Chinese (Mandarin)", gender: "Male", voice: "zh-CN-YunxiNeural" },
  { locale: "ja-JP", lang: "Japanese", gender: "Female", voice: "ja-JP-NanamiNeural" },
  { locale: "ja-JP", lang: "Japanese", gender: "Male", voice: "ja-JP-KeitaNeural" },
  { locale: "ko-KR", lang: "Korean", gender: "Female", voice: "ko-KR-SunHiNeural" },
  { locale: "ko-KR", lang: "Korean", gender: "Male", voice: "ko-KR-InJoonNeural" },
  { locale: "ar-SA", lang: "Arabic", gender: "Female", voice: "ar-SA-ZariyahNeural" },
  { locale: "ar-SA", lang: "Arabic", gender: "Male", voice: "ar-SA-HamedNeural" },
  { locale: "fa-IR", lang: "Persian", gender: "Female", voice: "fa-IR-DilaraNeural" },
  { locale: "fa-IR", lang: "Persian", gender: "Male", voice: "fa-IR-FaridNeural" },
];

export const FALLBACK_LOCALES = [
  ...new Set(FALLBACK_REGIONS.map((region) => region.locale)),
];
