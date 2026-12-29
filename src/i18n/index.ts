import { createContext, createElement, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { en, type Translations } from "./en";

export type Language = "en" | "km" | "zh-CN";

// Simplified Chinese (CH) is enabled for storefront shoppers.
export const chinesePreviewEnabled = true;

export function apiLanguage(lang: Language): Language {
  return lang;
}

const STORAGE_KEY = "bookly-language";
const DEFAULT_LANGUAGE: Language = "en";

export const translations: Record<Language, Translations> = {
  en,
  km: en,
  "zh-CN": en,
};

const loadedLanguages = new Set<Language>(["en"]);
const loadingPromises: Partial<Record<Language, Promise<Translations>>> = {};
let dictRevision = 0;

const ZH_FONT_LINK_ID = "bookly-zh-fonts";
const ZH_FONT_STYLESHEET = "https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700&family=Noto+Serif+SC:wght@600;700&display=swap";

/** Loads subsetted Simplified Chinese web fonts only when zh-CN is active, keeping en/km at zero extra bytes. */
export function ensureChineseFonts(): void {
  if (typeof document === "undefined" || document.getElementById(ZH_FONT_LINK_ID)) return;
  const link = document.createElement("link");
  link.id = ZH_FONT_LINK_ID;
  link.rel = "stylesheet";
  link.href = ZH_FONT_STYLESHEET;
  document.head.appendChild(link);
}

const listeners = new Set<() => void>();

/**
 * Dynamically loads Khmer or Simplified Chinese dictionaries only when requested,
 * keeping ~340 kB of non-English translations out of the initial English JS bundle.
 */
export function ensureLanguageLoaded(lang: Language): Promise<Translations> {
  if (loadedLanguages.has(lang)) return Promise.resolve(translations[lang]);
  const existing = loadingPromises[lang];
  if (existing) return existing;

  const loader = lang === "km"
    ? import("./km").then((m) => m.km)
    : import("./zh-CN").then((m) => m.zhCN);

  const promise = loader
    .then((dict) => {
      translations[lang] = dict;
      loadedLanguages.add(lang);
      dictRevision += 1;
      delete loadingPromises[lang];
      listeners.forEach((listener) => listener());
      return dict;
    })
    .catch(() => {
      delete loadingPromises[lang];
      return translations.en;
    });

  loadingPromises[lang] = promise;
  return promise;
}

let currentLanguage: Language = (() => {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "km" || (saved === "zh-CN" && chinesePreviewEnabled)) {
      document.documentElement.lang = saved;
      if (saved === "zh-CN") ensureChineseFonts();
      if (saved !== "en") void ensureLanguageLoaded(saved);
      return saved;
    }
  } catch {
    // localStorage may be disabled
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = DEFAULT_LANGUAGE;
  }
  return DEFAULT_LANGUAGE;
})();

export function getLanguage(): Language {
  return currentLanguage;
}

function getStoreSnapshot(): string {
  return `${currentLanguage}:${dictRevision}`;
}

export const LANGUAGE_CHANGED_EVENT = "bookly:language-changed";

export function setLanguage(lang: Language): void {
  if (lang === "zh-CN" && !chinesePreviewEnabled) return;
  if (currentLanguage === lang) {
    if (!loadedLanguages.has(lang)) void ensureLanguageLoaded(lang);
    return;
  }
  currentLanguage = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
    if (lang === "zh-CN") ensureChineseFonts();
  }
  if (!loadedLanguages.has(lang)) {
    void ensureLanguageLoaded(lang);
  }
  listeners.forEach((listener) => listener());
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGED_EVENT, { detail: { lang } }));
  }
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

/**
 * Resolve a dot-notated key from translations with fallback to English.
 */
export function translate(path: string, lang: Language = currentLanguage): string {
  const keys = path.split(".");
  const getNested = (obj: unknown): string | undefined => {
    let curr: unknown = obj;
    for (const key of keys) {
      if (curr && typeof curr === "object" && key in curr) {
        curr = (curr as Record<string, unknown>)[key];
      } else {
        return undefined;
      }
    }
    return typeof curr === "string" ? curr : undefined;
  };

  const val = getNested(translations[lang]);
  if (val !== undefined && val !== "") return val;
  const fallback = getNested(translations.en);
  if (fallback !== undefined) return fallback;
  return path;
}

/** Locales for Intl dates and numbers in each language; a browser without Khmer date names falls back to en-GB, not en-US. */
export const LOCALES: Record<Language, string[]> = { en: ["en-GB"], km: ["km-KH", "en-GB"], "zh-CN": ["zh-CN", "en-GB"] };

/** The dictionary of the current language, for code outside React (validation messages, toasts). */
export function getDict(): Translations {
  return translations[currentLanguage];
}

/**
 * A zod message that is read when the field is checked, so it follows the language switch:
 * `z.string().min(1, msg((d) => d.forms.enterName))`.
 */
export function msg(pick: (dict: Translations) => string) {
  return { error: () => pick(getDict()) };
}

// Parts of the site that stay English whatever the visitor picked (staff area, printed documents).
const FixedLanguage = createContext<Language | null>(null);

/** Keeps everything inside in English and sets <html lang="en"> while it is shown. */
export function EnglishOnly({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = "en";
    return () => {
      document.documentElement.lang = currentLanguage;
    };
  }, []);
  return createElement(FixedLanguage.Provider, { value: "en" }, children);
}

/**
 * Hook to access current language, setter, translations dictionary, and translate helper.
 */
export function useT() {
  useSyncExternalStore(subscribe, getStoreSnapshot, () => `${DEFAULT_LANGUAGE}:0`);
  const picked = currentLanguage;
  const lang = useContext(FixedLanguage) ?? picked;
  const dict = translations[lang];

  const t = (path: string, fallback?: string): string => {
    const res = translate(path, lang);
    if (res === path && fallback !== undefined) return fallback;
    return res;
  };

  return {
    lang,
    locale: LOCALES[lang],
    setLanguage,
    dict,
    t,
  };
}

export { en, type Translations };

/** "Showing 25–48 of 286 books" in the given language (see lib/pagination rangeSummary). */
export function rangeText(dict: Translations, from: number | null | undefined, to: number | null | undefined, total: number, noun: string): string {
  if (!total || !from || !to) return dict.ui.none(noun);
  return dict.ui.showing(from, to, total, noun);
}

/** A book format's name ("Paperback") in the given language; unknown formats are shown as they come. */
export function formatName(dict: Translations, format: string | null | undefined): string {
  if (!format) return "";
  return format in dict.formats ? dict.formats[format as keyof Translations["formats"]] : format[0].toUpperCase() + format.slice(1);
}
