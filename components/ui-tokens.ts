import { Ionicons } from "@expo/vector-icons";
import { Platform, type ViewStyle } from "react-native";
import type { MoodValue } from "../lib/api";
import type { CyclePhase } from "../lib/cycle";
import type { ThemeColors } from "./theme";

// Wellness Forest scenery palette — ported 1:1 from the marketing website's
// forest simulator (Marketing website/src/pages/Home.jsx). Distinct from
// HEALTH_ISSUE_COLORS/HABIT_CATEGORY_COLORS below, which color unrelated
// concepts (issue severity / habit category), not cycle-phase scenery.
export const FOREST_PHASE_COLORS = {
  sky: {
    period: ["#e2e8f0", "#cbd5e1"],
    follicular: ["#e0f2fe", "#bae6fd"],
    ovulation: ["#ffedd5", "#fed7aa"],
    luteal: ["#fef3c7", "#fde68a"],
  } as Record<CyclePhase, [string, string]>,
  hills: {
    period: ["#cbd5e1", "#94a3b8"],
    follicular: ["#95d5b2", "#74c69d"],
    ovulation: ["#74c69d", "#52b788"],
    luteal: ["#d97706", "#b45309"],
  } as Record<CyclePhase, [string, string]>,
  sun: {
    period: { color: "#cbd5e1", glow: null },
    follicular: { color: "#fbbf24", glow: "#f59e0b" },
    ovulation: { color: "#fbbf24", glow: "#f59e0b" },
    luteal: { color: "#f97316", glow: "#ea580c" },
  } as Record<CyclePhase, { color: string; glow: string | null }>,
};

// Full mood taxonomy shown in the day-log modal's Mood section. Order matches
// the reference tracker app's grid. "emotional"/"tired"/"neutral" stay valid
// MoodValues (older logs may hold them) but aren't offered as chips anymore —
// their closest replacements ("moodSwings"/"lowEnergy"/"apathetic") are.
export const MOOD_OPTIONS: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: MoodValue;
}[] = [
  { icon: "leaf-outline", label: "Calm", value: "calm" },
  { icon: "happy-outline", label: "Happy", value: "happy" },
  { icon: "sunny-outline", label: "Energetic", value: "energetic" },
  { icon: "flame-outline", label: "Frisky", value: "frisky" },
  { icon: "shuffle-outline", label: "Mood swings", value: "moodSwings" },
  { icon: "flash-outline", label: "Irritated", value: "irritable" },
  { icon: "sad-outline", label: "Sad", value: "sad" },
  { icon: "alert-circle-outline", label: "Anxious", value: "anxious" },
  { icon: "rainy-outline", label: "Depressed", value: "depressed" },
  { icon: "cloudy-outline", label: "Feeling guilty", value: "guilty" },
  { icon: "repeat-outline", label: "Obsessive thoughts", value: "obsessive" },
  { icon: "battery-dead-outline", label: "Low energy", value: "lowEnergy" },
  { icon: "remove-circle-outline", label: "Apathetic", value: "apathetic" },
  { icon: "help-circle-outline", label: "Confused", value: "confused" },
  { icon: "thumbs-down-outline", label: "Very self-critical", value: "selfCritical" },
];

// Health issue accent-color source hexes (health-issues.tsx) — maps a fixed
// content hex tag to a theme color for the issue card accent.
export const HEALTH_ISSUE_COLORS = {
  red: "#ef4444",
  orange: "#f97316",
  amber: "#fbbf24",
  pink: "#ec4899",
  purple: "#8b5cf6",
};

// Habit-idea category colors (habits.tsx) — tags a suggested habit's card
// accent and is pattern-matched back to a theme color when rendering.
export const HABIT_CATEGORY_COLORS = {
  sleep: "#7c3aed",
  nutrition: "#d97706",
  movement: "#0f766e",
  mind: "#0284c7",
  care: "#e8618f",
};

/** The page behind the sign-in screens: one flat colour, like every other screen. */
export function getScreenGradient(colors: ThemeColors, _isDark: boolean) {
  return [colors.background, colors.background, colors.background];
}

export function getSurfaceGradient(colors: ThemeColors, isDark: boolean) {
  return isDark
    ? [colors.surface, colors.surfaceSoft]
    : [colors.surface, "#fbfdff"];
}

export function getHeroGradient(_colors: ThemeColors, isDark: boolean) {
  // Deep berry, the brand's dark surface (the website's footer and heroes). It
  // always carries white text (8:1+ on every stop). Dark mode lifts it, so the
  // card still stands off the page.
  return isDark ? ["#6A2347", "#561C3B", "#481732"] : ["#4A1431", "#380F26", "#2B0A1C"];
}

export function getActionGradient(colors: ThemeColors) {
  return [colors.primary, colors.accent];
}

export function getSoftTints(colors: ThemeColors) {
  return {
    rose: colors.roseLight,
    pink: colors.primaryLight,
    lavender: colors.lavenderLight,
    purple: colors.accentLight,
    mint: colors.mintLight,
    emerald: colors.successLight,
    teal: colors.secondaryLight,
    amber: colors.warningLight,
    blue: colors.infoLight,
    danger: colors.dangerLight,
    sky: colors.skyLight,
    gold: colors.goldLight,
  };
}

// Colorful category accents for the day-log modal's option groups (Flow,
// Mood, Physical symptoms, ...) — each pairs a solid icon/text color with its
// pale background wash so every symptom category reads as its own color,
// mirroring how the reference tracker app color-codes its logging chips.
export function getLogCategoryTints(colors: ThemeColors) {
  // Every section wears brand rose; its icon and title tell it apart.
  const rose = { color: colors.primaryDark, light: colors.primaryLight, fill: colors.primary };
  return {
    flow: rose, ovulation: rose, sex: rose, mood: rose, symptoms: rose, discharge: rose,
    digestion: rose, pregnancy: rose, activity: rose, energy: rose, skin: rose,
  };
}

export type LogCategoryTint = ReturnType<typeof getLogCategoryTints>[keyof ReturnType<typeof getLogCategoryTints>];

export function getSeverityColor(
  value: number,
  colors: ThemeColors,
  thresholds: { warning: number; danger: number } = { warning: 33, danger: 66 },
) {
  if (value >= thresholds.danger) return colors.danger;
  if (value >= thresholds.warning) return colors.warning;
  return colors.success;
}

// Android drew `boxShadow` only from API 28 (Android 9); older budget phones
// keep the legacy elevation shadow.
const LAYERED_SHADOWS = Platform.OS !== "android" || Number(Platform.Version) >= 28;

// The card edge: a hairline ring (not a border, so layouts don't move) and a
// barely-there shadow. Cards sit flat on the page, as on the website; in dark
// mode the ring is a faint light edge.
const CARD_SHADOW = {
  light: "0 0 0 1px rgba(43, 10, 28, 0.065), 0 1px 2px rgba(43, 10, 28, 0.03)",
  dark: "0 0 0 1px rgba(255, 255, 255, 0.07), 0 1px 2px rgba(12, 3, 8, 0.4)",
};

export function getShadow(colors: ThemeColors, isDark: boolean): ViewStyle {
  if (LAYERED_SHADOWS) {
    return { boxShadow: isDark ? CARD_SHADOW.dark : CARD_SHADOW.light };
  }
  return {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDark ? 0.24 : 0.05,
    shadowRadius: 6,
    elevation: 1,
  };
}

/**
 * A soft lift under a filled accent element (the hero card, today's day, the
 * primary quick action), tinted with `color` but quiet enough to read as a
 * shadow, never a glow. Dark mode gets a plain one.
 */
export function getGlow(color: string, isDark: boolean, strength: "soft" | "strong" = "soft"): ViewStyle {
  if (isDark) {
    if (LAYERED_SHADOWS) return { boxShadow: `0 2px 6px rgba(0, 0, 0, 0.35), 0 ${strength === "strong" ? 14 : 8}px ${strength === "strong" ? 28 : 18}px -8px rgba(0, 0, 0, 0.55)` };
    return { shadowColor: "#000000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 14, elevation: 4 };
  }
  const [near, far] = strength === "strong" ? [0.1, 0.2] : [0.08, 0.14];
  if (LAYERED_SHADOWS) {
    return { boxShadow: `0 2px 6px ${withAlpha(color, near)}, 0 ${strength === "strong" ? 16 : 10}px ${strength === "strong" ? 32 : 22}px -8px ${withAlpha(color, far)}` };
  }
  return { shadowColor: color, shadowOffset: { width: 0, height: 8 }, shadowOpacity: far, shadowRadius: 18, elevation: 5 };
}

/** "#D22E66" (or "#D26") + 0.3 → "rgba(210, 46, 102, 0.3)"; other colour strings pass through. */
export function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())?.[1];
  if (!hex) return color;
  const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
