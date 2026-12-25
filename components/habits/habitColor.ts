import type { ThemeColors } from "../theme";
import { HABIT_CATEGORY_COLORS } from "../ui-tokens";
import type { HabitSuggestion } from "../../lib/api";

/** Every habit is drawn in brand rose; the stored colour is kept for older app versions. */
export function resolveHabitColor(_hex: string, colors: ThemeColors) {
  return colors.primary;
}

/** The colour a suggestion is stored with once added. */
export const suggestionColor = (idea: HabitSuggestion) => HABIT_CATEGORY_COLORS[idea.category];
