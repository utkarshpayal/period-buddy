import { createInstance } from "i18next";
import hi from "./hi.json";

/**
 * App language (English / Hindi), on i18next. The English text itself is the
 * key, so code keeps writing plain English and a string without a Hindi line
 * in hi.json simply shows in English.
 *
 * Most text needs no code at all: `Text` and `TextInput` in
 * lib/react-native-shim.tsx pass what they draw through `translateText`. Only
 * text drawn elsewhere (Animated.Text, native dialogs) calls it by hand.
 * Text a person wrote opts out with <Text userText>.
 */
export type AppLanguage = "en" | "hi";

export const APP_LANGUAGES: { code: AppLanguage; label: string; short: string }[] = [
  { code: "en", label: "English", short: "EN" },
  { code: "hi", label: "हिन्दी", short: "हि" },
];

const i18n = createInstance();
i18n.init({
  lng: "en",
  fallbackLng: false,
  resources: { en: { translation: {} }, hi: { translation: hi } },
  // Keys are sentences: dots and colons in them are just punctuation.
  keySeparator: false,
  nsSeparator: false,
  pluralSeparator: "__",
  contextSeparator: "__",
  interpolation: { escapeValue: false },
  initAsync: false,
  showSupportNotice: false,
} as Parameters<typeof i18n.init>[0]);

export const getAppLanguage = () => i18n.language as AppLanguage;

export function setI18nLanguage(language: AppLanguage) {
  if (language === i18n.language) return;
  cache.clear();
  void i18n.changeLanguage(language);
}

export function subscribeLanguage(listener: () => void) {
  i18n.on("languageChanged", listener);
  return () => i18n.off("languageChanged", listener);
}

const DEVANAGARI = /[\u0900-\u097F]/;
export const hasDevanagari = (text: string) => DEVANAGARI.test(text);

// Dates are formatted in English all over the app; these words become Hindi
// when a string is nothing but a date.
const MONTHS = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
const WEEKDAYS: Record<string, string> = { mon: "सोम", tue: "मंगल", wed: "बुध", thu: "गुरु", fri: "शुक्र", sat: "शनि", sun: "रवि" };
const MONTH_WORD = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const DAY_WORD = "(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:day|sday|nesday|rsday|urday)?";
const DATE_ONLY = new RegExp(`^(?=.*[A-Za-z])(?:${MONTH_WORD}|${DAY_WORD}|\\d{1,4}|[\\s,.\\u00A0–-])+$`);

function translateDate(text: string): string | null {
  if (!DATE_ONLY.test(text)) return null;
  return text
    .replace(new RegExp(`\\b(${MONTH_WORD})([ \\u00A0])(\\d{1,2})(?!\\d)`, "g"), "$3$2$1") // "January 14" → "14 January"
    .replace(new RegExp(`\\b${MONTH_WORD}\\b`, "g"), (m) => MONTHS["janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m.slice(0, 3).toLowerCase()) / 3])
    .replace(new RegExp(`\\b${DAY_WORD}\\b`, "g"), (d) => WEEKDAYS[d.slice(0, 3).toLowerCase()] + (d.length > 3 ? "वार" : ""));
}

type Pattern = { regex: RegExp; names: string[]; key: string; fixedLetters: number };
let patterns: Pattern[] | null = null;

/** Keys with {{n}} slots, matched against finished English like "In 20 days". */
function getPatterns(): Pattern[] {
  patterns ??= Object.keys(hi)
    .filter((key) => key.includes("{{"))
    // Most fixed text first, so "In {{0}} days" wins over "{{0}} days".
    .sort((a, b) => b.replace(/\{\{\w+\}\}/g, "").length - a.replace(/\{\{\w+\}\}/g, "").length)
    .map((key) => {
      const names: string[] = [];
      const source = key
        .split(/(\{\{\w+\}\})/)
        .map((part, i, parts) => {
          const slot = /^\{\{(\w+)\}\}$/.exec(part);
          if (!slot) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          names.push(slot[1]);
          // A slot stuck to a word or another slot ("day{{1}}") may be empty.
          return i > 0 && (/[A-Za-z]$/.test(parts[i - 1]) || (parts[i - 1] === "" && i > 1)) ? "(.*?)" : "(.+?)";
        })
        .join("");
      return { regex: new RegExp(`^${source}$`, "s"), names, key, fixedLetters: key.replace(/\{\{\w+\}\}|[^A-Za-z]/g, "").length };
    });
  return patterns;
}

let lowerKeys: Map<string, string> | null = null;

/** English words other than a name or two: a phrase we have no Hindi for. */
const isEnglishPhrase = (value: string) =>
  !hasDevanagari(value) && (value.split(/\s+/).length > 3 || (/\s/.test(value) && /(?:^|\s)[a-z]{2,}/.test(value)));

const cache = new Map<string, string>();
const CACHE_LIMIT = 4000;

function lookup(text: string, depth = 0): string {
  if (i18n.exists(text)) return i18n.t(text);
  // "after your period" inside a sentence has the same Hindi as the heading.
  lowerKeys ??= new Map(Object.keys(hi).map((key) => [key.toLowerCase(), key]));
  const sameWords = lowerKeys.get(text.toLowerCase());
  if (sameWords) return i18n.t(sameWords);
  const date = translateDate(text);
  if (date) return date;
  if (depth > 2) return text;
  // "Day 10 · Follicular phase": each part on its own.
  if (text.includes(" · ")) return text.split(" · ").map((part) => lookup(part, depth + 1)).join(" · ");
  for (const { regex, names, key, fixedLetters } of getPatterns()) {
    const match = regex.exec(text);
    if (!match) continue;
    const values = Object.fromEntries(names.map((name, i) => [name, lookup(match[i + 1], depth + 1)]));
    // A short pattern like "Try {{0}}" also fits whole English sentences from
    // the server; leave those alone instead of mixing two languages. One with
    // next to no words ("{{0}} of {{1}}") only takes numbers and known words.
    const parts = Object.values(values);
    if (fixedLetters < 16 && parts.some(isEnglishPhrase)) continue;
    if (fixedLetters < 4 && parts.some((value) => /[A-Za-z]/.test(value) && !hasDevanagari(value))) continue;
    return i18n.t(key, values);
  }
  return text;
}

/**
 * The text in the app's language; anything without a translation comes back
 * unchanged. Components pass `useAppLanguage()`: the React Compiler reuses a
 * result until an argument changes, so without it a switch wouldn't show.
 */
export function translateText(text: string, language: AppLanguage = getAppLanguage()): string {
  if (language === "en" || !/[A-Za-z]/.test(text)) return text;
  const known = cache.get(text);
  if (known !== undefined) return known;
  const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
  const result = before + lookup(core.replace(/\s+/g, (space) => (space.includes("\u00A0") ? space : " "))) + after;
  if (cache.size > CACHE_LIMIT) cache.clear();
  cache.set(text, result);
  return result;
}

const WEEKDAY_LETTERS: Record<AppLanguage, string[]> = {
  en: ["M", "T", "W", "T", "F", "S", "S"],
  hi: ["सो", "मं", "बु", "गु", "शु", "श", "र"],
};

/** Calendar column heading. By position, since "T" and "S" each mean two days. Monday is 0. */
export const weekdayLetter = (mondayIndex: number, language: AppLanguage) => WEEKDAY_LETTERS[language][mondayIndex % 7];
