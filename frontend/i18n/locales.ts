export type SupportedLanguage =
  | "en"
  | "hi"
  | "gu"
  | "mr"
  | "bn"
  | "ta"
  | "te"
  | "kn"
  | "ml"
  | "pa"
  | "ur"
  | "xx";

export interface LocaleMeta {
  code: SupportedLanguage;
  nativeName: string;
  englishName: string;
  bcp47: string;
  dir: "ltr" | "rtl";
  script:
    | "latin"
    | "devanagari"
    | "gujarati"
    | "bengali"
    | "tamil"
    | "telugu"
    | "kannada"
    | "malayalam"
    | "gurmukhi"
    | "arabic";
  status: "source" | "draft" | "pseudo";
}

export const LOCALES: LocaleMeta[] = [
  { code: "en", nativeName: "English", englishName: "English", bcp47: "en-IN", dir: "ltr", script: "latin", status: "source" },
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", bcp47: "hi-IN", dir: "ltr", script: "devanagari", status: "draft" },
  { code: "gu", nativeName: "ગુજરાતી", englishName: "Gujarati", bcp47: "gu-IN", dir: "ltr", script: "gujarati", status: "draft" },
  { code: "mr", nativeName: "मराठी", englishName: "Marathi", bcp47: "mr-IN", dir: "ltr", script: "devanagari", status: "draft" },
  { code: "bn", nativeName: "বাংলা", englishName: "Bengali", bcp47: "bn-IN", dir: "ltr", script: "bengali", status: "draft" },
  { code: "ta", nativeName: "தமிழ்", englishName: "Tamil", bcp47: "ta-IN", dir: "ltr", script: "tamil", status: "draft" },
  { code: "te", nativeName: "తెలుగు", englishName: "Telugu", bcp47: "te-IN", dir: "ltr", script: "telugu", status: "draft" },
  { code: "kn", nativeName: "ಕನ್ನಡ", englishName: "Kannada", bcp47: "kn-IN", dir: "ltr", script: "kannada", status: "draft" },
  { code: "ml", nativeName: "മലയാളം", englishName: "Malayalam", bcp47: "ml-IN", dir: "ltr", script: "malayalam", status: "draft" },
  { code: "pa", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", bcp47: "pa-IN", dir: "ltr", script: "gurmukhi", status: "draft" },
  { code: "ur", nativeName: "اردو", englishName: "Urdu", bcp47: "ur-PK", dir: "rtl", script: "arabic", status: "draft" },
];

export const USER_SELECTABLE_LOCALES = LOCALES;

export const PSEUDO_LOCALE: LocaleMeta = {
  code: "xx",
  nativeName: "Pseudo (QA)",
  englishName: "Pseudo-Locale",
  bcp47: "en-XA",
  dir: "ltr",
  script: "latin",
  status: "pseudo",
};

export const ALL_LOCALE_CODES: SupportedLanguage[] = [...LOCALES.map((l) => l.code), "xx"];

export function isSupportedLocale(val?: string | null): val is SupportedLanguage {
  if (!val) return false;
  return ALL_LOCALE_CODES.includes(val as SupportedLanguage);
}

export function getLocaleMeta(code?: string | null): LocaleMeta {
  if (code === "xx") return PSEUDO_LOCALE;
  return LOCALES.find((l) => l.code === code) || LOCALES[0];
}
