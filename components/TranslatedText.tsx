import React from "react";
import { Text } from "react-native";
import Animated from "react-native-reanimated";
import { Text as SvgTextBase, type TextProps } from "react-native-svg";
import { translateText, weekdayLetter } from "../lib/i18n";
import { useAppLanguage } from "../lib/language";

// Reanimated and react-native-svg draw their own text, past the shared `Text`
// that translates (lib/react-native-shim.tsx). Use these instead of
// `Animated.Text` and svg's `Text`, so those words follow the app's language.

export const AnimatedText = Animated.createAnimatedComponent(Text);

export function SvgText({ children, ...props }: TextProps) {
  const language = useAppLanguage();
  return <SvgTextBase {...props}>{typeof children === "string" ? translateText(children, language) : children}</SvgTextBase>;
}

/** One calendar column letter inside a `<Text>`; Monday is 0. */
export function WeekdayLetter({ index }: { index: number }) {
  const language = useAppLanguage();
  return <>{weekdayLetter(index, language)}</>;
}
