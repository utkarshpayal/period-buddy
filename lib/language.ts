import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { getAppLanguage, setI18nLanguage, subscribeLanguage, type AppLanguage } from "./i18n";

const LANGUAGE_KEY = "period-buddy.language";

/** The phone's own language, for a first launch. */
function deviceLanguage(): AppLanguage {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith("hi") ? "hi" : "en";
  } catch {
    return "en";
  }
}

/** Runs before the first screen is drawn (app/_layout.tsx), so the wrong language never flashes. */
export async function loadLanguage() {
  const saved = await AsyncStorage.getItem(LANGUAGE_KEY).catch(() => null);
  setI18nLanguage(saved === "en" || saved === "hi" ? saved : deviceLanguage());
}

export function setAppLanguage(language: AppLanguage) {
  setI18nLanguage(language);
  AsyncStorage.setItem(LANGUAGE_KEY, language).catch(() => {});
}

export function useAppLanguage(): AppLanguage {
  return useSyncExternalStore(subscribeLanguage, getAppLanguage, getAppLanguage);
}
