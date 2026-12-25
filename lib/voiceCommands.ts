import { FEATURE_REGISTRY } from "./appConfig";

/**
 * What voice mode can do on the phone itself, with no React in here
 * (unit-tested in lib/__tests__/voiceCommands.test.ts).
 *
 * The backend's voice agent decides most turns (period-buddy-be
 * utils/voiceAgent.js); it answers with a screen key from VOICE_ROUTES, so
 * the keys must match that file's VOICE_SCREENS. A few short commands are
 * matched here instead, so they are instant and work offline.
 */

/**
 * `tab`: switched to, not pushed. `ends`: the assistant stops there, because
 * the screen plays sound it would hear, or is a form to fill in by hand.
 */
export type VoiceRoute = { route: string; tab?: boolean; ends?: boolean };

const OWNER_EXTRA: Record<string, VoiceRoute> = {
  home: { route: "/(app)/(dashboard)/home", tab: true },
  tracker: { route: "/(app)/(dashboard)/tracker", tab: true },
  logToday: { route: "/(app)/(dashboard)/tracker?log=today", tab: true, ends: true },
  care: { route: "/(app)/(dashboard)/care", tab: true },
  profile: { route: "/(app)/(dashboard)/profile", tab: true },
  // A tab too (hidden), not a stack screen.
  community: { route: "/(app)/(dashboard)/community", tab: true },
  videos: { route: "/(app)/reels", ends: true },
  chats: { route: "/(app)/qa-history" },
  notifications: { route: "/(app)/notifications" },
  notificationSettings: { route: "/(app)/notification-settings" },
  privacy: { route: "/(app)/privacy" },
  appLock: { route: "/(app)/app-lock" },
  editProfile: { route: "/(app)/edit-profile" },
  subscription: { route: "/(app)/subscription" },
  support: { route: "/(app)/support-tickets" },
  customizeHome: { route: "/(app)/customize-home" },
  importData: { route: "/(app)/import-data" },
};

const OWNER_ROUTES: Record<string, VoiceRoute> = {
  ...Object.fromEntries(FEATURE_REGISTRY.filter((f) => f.key !== "nuraAi").map((f) => [f.key, { route: f.route }])),
  ...OWNER_EXTRA,
};

const VIEWER_ROUTES: Record<string, VoiceRoute> = {
  partnerOverview: { route: "/(app)/(partner-view)/overview", tab: true },
  partnerChat: { route: "/(app)/(partner-view)/chat", tab: true },
  community: { route: "/(app)/(partner-view)/forum", tab: true },
  account: { route: "/(app)/(partner-view)/account", tab: true },
  consultation: { route: "/(app)/consultation" },
  blogs: { route: "/(app)/blogs" },
  chats: { route: "/(app)/qa-history" },
  notifications: { route: "/(app)/notifications" },
  privacy: { route: "/(app)/privacy" },
  support: { route: "/(app)/support-tickets" },
};

export const voiceRoutes = (isViewer: boolean) => (isViewer ? VIEWER_ROUTES : OWNER_ROUTES);

export type LocalVoiceCommand = { type: "close" } | { type: "undo" } | { type: "back" } | { type: "theme"; dark: boolean } | { type: "language"; language: "en" | "hi" };

const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const CLOSE = new Set([
  "stop", "stop listening", "close", "exit", "quit", "bye", "bye bye", "goodbye", "bye nura", "end", "thats all", "thats it", "im done",
  "nothing else", "thank you bye", "thanks bye", "ok bye", "okay bye",
  "band karo", "band kar do", "bas", "bas karo", "ruk jao", "chup", "ho gaya bas",
  "बंद करो", "बंद कर दो", "बस", "बस करो", "रुक जाओ", "रुको", "बाय", "अलविदा", "स्टॉप",
]);

const UNDO = new Set([
  "undo", "undo that", "undo it", "undo this", "take that back", "take it back", "that was wrong", "thats wrong", "wapas lo", "undo karo", "undo kar do",
  "अनडू", "अनडू करो", "अंडू करो", "वापस लो", "इसे हटा दो", "वो हटा दो",
]);

const BACK = new Set(["back", "go back", "back jao", "peeche jao", "piche jao", "wapas jao", "वापस जाओ", "पीछे जाओ", "बैक", "बैक जाओ"]);

const DARK = /\b(dark|night)\s*(mode|theme)\b|(डार्क|नाइट)\s*(मोड|थीम)/;
const LIGHT = /\b(light|day)\s*(mode|theme)\b|(लाइट|डे)\s*(मोड|थीम)/;
const OFF = /\b(off|band|hatao|disable|stop)\b|बंद|ऑफ|हटा/;
// "Is dark mode bad for my eyes?" is a question, not a command.
const ASKS = /\b(is|are|why|what|does|should|kya|kyu|kyun|kyon)\b|क्या|क्यों/;
const LANGUAGE_VERB = /\b(app|language|bhasha|switch|change|karo|kar do)\b|ऐप|एप|भाषा|करो|कर दो|बदल/;

/** A short command the phone can run by itself, or null to ask the voice agent. */
export function matchLocalCommand(heard: string): LocalVoiceCommand | null {
  const text = plain(heard);
  if (!text) return null;
  if (CLOSE.has(text)) return { type: "close" };
  if (UNDO.has(text)) return { type: "undo" };
  if (BACK.has(text)) return { type: "back" };
  if (text.split(" ").length > 8 || ASKS.test(text)) return null;
  if (DARK.test(text)) return { type: "theme", dark: !OFF.test(text) };
  if (LIGHT.test(text)) return { type: "theme", dark: OFF.test(text) };
  if (LANGUAGE_VERB.test(text)) {
    if (/\bhindi\b|हिंदी|हिन्दी/.test(text)) return { type: "language", language: "hi" };
    if (/\benglish\b|अंग्रेज़ी|अंग्रेजी|इंग्लिश/.test(text)) return { type: "language", language: "en" };
  }
  return null;
}

/** What a voice save wrote, as the server reports it (`saved` in the reply). */
export type VoiceSaved = {
  flow?: string;
  moods?: string[];
  energy?: string;
  symptoms?: string[];
  removeSymptoms?: string[];
  sleepHours?: number;
  waterIntake?: number;
  weight?: number;
  temperature?: number;
  stressLevel?: number;
  medication?: string[];
  digestion?: string;
  skin?: string;
  discharge?: string;
  exercise?: string[];
  isIntimate?: boolean;
  note?: string;
};

const LABELS: Record<string, string> = {
  moodSwings: "Mood swings",
  irritable: "Irritated",
  guilty: "Feeling guilty",
  obsessive: "Obsessive thoughts",
  lowEnergy: "Low energy",
  selfCritical: "Very self-critical",
  constipated: "Constipation",
  bloated: "Bloating",
  "didnt-exercise": "Didn't exercise",
  "aerobics-dancing": "Aerobics & dancing",
};
const label = (value: string) => {
  if (LABELS[value]) return LABELS[value];
  const words = value.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * The saved values as short tags, so the person can see what was really
 * written, not just hear that it was. `own` marks their own words (a
 * medicine, a note), which are never translated.
 */
export function savedTags(saved: VoiceSaved): { text: string; own?: boolean }[] {
  const tags: { text: string; own?: boolean }[] = [];
  const add = (text: string, own = false) => tags.push(own ? { text, own } : { text });
  if (saved.flow) add(saved.flow === "none" ? "No flow" : saved.flow === "spotting" ? "Spotting" : `${label(saved.flow)} flow`);
  saved.symptoms?.forEach((s) => add(label(s)));
  saved.removeSymptoms?.forEach((s) => add(`Removed: ${label(s)}`));
  saved.moods?.forEach((m) => add(label(m)));
  if (saved.energy) add(`Energy: ${saved.energy}`);
  if (saved.sleepHours !== undefined) add(`${saved.sleepHours} h sleep`);
  if (saved.waterIntake !== undefined) add(`${saved.waterIntake} ml water`);
  if (saved.weight !== undefined) add(`${saved.weight} kg`);
  if (saved.temperature !== undefined) add(`${saved.temperature} °C`);
  if (saved.stressLevel !== undefined) add(`Stress ${saved.stressLevel}/10`);
  if (saved.digestion) add(saved.digestion === "normal" ? "Normal digestion" : label(saved.digestion));
  if (saved.skin) add(saved.skin === "acne" ? "Acne" : `${label(saved.skin)} skin`);
  if (saved.discharge) add(saved.discharge === "none" ? "No discharge" : `${label(saved.discharge)} discharge`);
  saved.exercise?.forEach((e) => add(label(e)));
  if (saved.isIntimate !== undefined) add(saved.isIntimate ? "Intimate day" : "Not an intimate day");
  saved.medication?.forEach((m) => add(m, true));
  if (saved.note) add(saved.note, true);
  return tags;
}

/** The language someone really spoke: English or Hindi when detected, else the one picked for the chat. */
export function spokenLanguage<T extends string>(detected: string | null | undefined, picked: T): T | "en-IN" | "hi-IN" {
  return detected === "en-IN" || detected === "hi-IN" ? detected : picked;
}
