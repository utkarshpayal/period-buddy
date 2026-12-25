import React from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";
import { GradientCard } from "./GradientCard";
import { useTheme } from "./theme";
import { getHeroGradient } from "./ui-tokens";

/**
 * The one way a screen opens with a statement: the berry card with a small
 * line, a big title and a sentence. At most one per screen; anything else goes
 * in `children`. Never tint a top card another colour.
 */
export function HeroCard({ eyebrow, title, body, style, children }: {
  eyebrow?: string;
  title: string;
  body?: string;
  /** Margins around the card. */
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const { colors, fonts, isDark } = useTheme();
  return (
    <GradientCard colors={getHeroGradient(colors, isDark)} containerStyle={style} style={{ padding: 22 }}>
      {eyebrow ? (
        <Text maxFontSizeMultiplier={1.3} style={{ marginBottom: 6, fontSize: 13.5, lineHeight: 19, fontWeight: "600", color: "rgba(255,255,255,0.75)", fontFamily: fonts.body }}>
          {eyebrow}
        </Text>
      ) : null}
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.25} style={{ fontSize: 24, lineHeight: 30, fontWeight: "800", letterSpacing: -0.6, color: "#FFFFFF", fontFamily: fonts.heading }}>
        {title}
      </Text>
      {body ? (
        <Text maxFontSizeMultiplier={1.3} style={{ marginTop: 8, fontSize: 15, lineHeight: 22, color: "rgba(255,255,255,0.88)", fontFamily: fonts.body }}>
          {body}
        </Text>
      ) : null}
      {children ? <View style={{ marginTop: 14 }}>{children}</View> : null}
    </GradientCard>
  );
}
