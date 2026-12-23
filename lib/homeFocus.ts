// What Home leads with, from what the person told us in onboarding (their
// goal, saved as CycleSettings.trackingGoal), their age and pregnancy mode.
// Pure, so it's unit-tested (lib/__tests__/homeFocus.test.ts).

import type { TrackingGoal } from "./onboarding";

export type HomeFocus = {
  /** Show the fertile-window dates on the cycle card at all. */
  showFertile: boolean;
  /** Label for those dates: worded for the person's goal. */
  fertileLabel: string;
  /** One small line under the card, or null. */
  footnote: string | null;
  /** The "Talk to a gynaecologist" card's line, worded for the goal. */
  careLine: string;
};

const CARE_LINES: Record<TrackingGoal, string> = {
  track_period: "Questions about your periods? Get a private answer.",
  manage_symptoms: "Symptoms bothering you? A gynaecologist can help.",
  achieve_pregnancy: "Planning a pregnancy? Get advice that fits you.",
  avoid_pregnancy: "Questions about contraception? Ask privately.",
  general_health: "Private video consults with Nura's gynaecologists.",
};

export function homeFocus(opts: {
  goal?: TrackingGoal | null;
  minor: boolean;
  pregnancyMode?: boolean;
}): HomeFocus {
  const goal: TrackingGoal = opts.goal ?? "track_period";
  // Under 18: no fertile window up front; the tracker and calendar still
  // show it for anyone who looks. Pregnancy mode: it means nothing.
  if (opts.minor || opts.pregnancyMode) {
    return { showFertile: false, fertileLabel: "Fertile window", footnote: null, careLine: CARE_LINES[goal] };
  }
  if (goal === "achieve_pregnancy") {
    return { showFertile: true, fertileLabel: "Best days to try", footnote: null, careLine: CARE_LINES[goal] };
  }
  if (goal === "avoid_pregnancy") {
    return {
      showFertile: true,
      fertileLabel: "Higher-chance days",
      // A calendar estimate is never a safe-day promise.
      footnote: "An estimate, not a form of contraception.",
      careLine: CARE_LINES[goal],
    };
  }
  return { showFertile: true, fertileLabel: "Fertile window", footnote: null, careLine: CARE_LINES[goal] };
}

export type CycleSummary = {
  /** Big value: "28–31 days", "About 29 days" or null while there's no history. */
  value: string | null;
  /** Pill: "Regular", "Varies a lot" or "Outside the usual range"; null when unknown. */
  status: string | null;
  tone: "good" | "watch" | "neutral";
  /** One plain line under it. */
  line: string;
};

/**
 * Real facts about the person's cycles, from the backend's predictions (never
 * a score): the range of their recent lengths and whether they're regular.
 * Regularity and normal range are the backend's call; this only words them.
 */
export function cycleSummary(p: {
  lengths: number[];
  isRegular?: boolean | null;
  outsideNormalRange?: boolean;
  normalCycleRange?: { min: number; max: number };
} | null): CycleSummary {
  const lengths = (p?.lengths ?? []).filter((n) => Number.isFinite(n) && n > 0);
  if (!p || lengths.length === 0) {
    return { value: null, status: null, tone: "neutral", line: "Shows after your next period." };
  }
  const min = Math.min(...lengths);
  const max = Math.max(...lengths);
  const value = min === max ? `About ${min} days` : `${min}–${max} days`;
  const cycles = lengths.length === 1 ? "1 cycle" : `${lengths.length} cycles`;
  if (p.outsideNormalRange) {
    const r = p.normalCycleRange;
    const line = r ? `Usual is ${r.min}–${r.max} days. Worth asking a doctor.` : "Worth asking a doctor.";
    return { value, status: "Outside the usual range", tone: "watch", line };
  }
  if (p.isRegular === false) {
    return { value, status: "Varies a lot", tone: "watch", line: `From your last ${cycles}.` };
  }
  if (p.isRegular === true) {
    return { value, status: "Regular", tone: "good", line: `From your last ${cycles}.` };
  }
  return { value, status: null, tone: "neutral", line: `From your last ${cycles}.` };
}
