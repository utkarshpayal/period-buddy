import React, { useEffect } from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { GradientCard } from "./GradientCard";
import { useTheme } from "./theme";
import { useContentWidth } from "../lib/layout";
import { getHeroGradient } from "./ui-tokens";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING = 92;
const STROKE = 6;
const R = (RING - STROKE) / 2;
const LENGTH = 2 * Math.PI * R;

/** Today's place in the cycle, drawn round to it once; for berry cards. */
export function DayRing({ day, of }: { day: number; of: number }) {
  const { colors, fonts } = useTheme();
  const reduceMotion = useReducedMotion();
  const target = Math.min(1, day / Math.max(1, of));
  const progress = useSharedValue(reduceMotion ? target : 0);
  useEffect(() => {
    progress.value = reduceMotion ? target : withDelay(250, withTiming(target, { duration: 1100, easing: Easing.out(Easing.cubic) }));
  }, [progress, reduceMotion, target]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - progress.value) }));

  return (
    <View accessible accessibilityLabel={`Cycle day ${day}`} style={{ width: RING, height: RING, alignItems: "center", justifyContent: "center" }}>
      <Svg width={RING} height={RING} style={{ position: "absolute" }}>
        <Circle cx={RING / 2} cy={RING / 2} r={R} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={STROKE} />
        <AnimatedCircle
          cx={RING / 2}
          cy={RING / 2}
          r={R}
          fill="none"
          stroke={colors.coral}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${LENGTH} ${LENGTH}`}
          animatedProps={arc}
          transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
        />
      </Svg>
      <Text maxFontSizeMultiplier={1.1} style={{ fontSize: 13, lineHeight: 16, color: "#FFFFFF", opacity: 0.72, fontFamily: fonts.body }}>
        Day
      </Text>
      <Text
        maxFontSizeMultiplier={1.1}
        style={{ fontSize: 30, lineHeight: 34, fontWeight: "700", letterSpacing: -1.2, fontVariant: ["tabular-nums"], color: "#FFFFFF", fontFamily: fonts.heading }}
      >
        {day}
      </Text>
    </View>
  );
}

/** Home's cycle card: where you are, and the dates people plan around. */
export function CycleCard({
  day,
  cycleLength,
  title,
  subtitle,
  facts,
  footnote,
  style,
}: {
  /** Left out, the ring isn't drawn. */
  day?: number;
  cycleLength: number;
  title: string;
  subtitle?: string;
  facts: { label: string; value: string; detail?: string }[];
  footnote?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, fonts, isDark } = useTheme();
  const narrow = useContentWidth() < 350;
  return (
    <GradientCard colors={getHeroGradient(colors, isDark)} containerStyle={[{ marginHorizontal: 24, marginBottom: 24 }, style]} style={{ padding: 22, gap: 20 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            numberOfLines={3}
            maxFontSizeMultiplier={1.2}
            style={{ fontSize: narrow ? 23 : 28, lineHeight: narrow ? 28 : 33, fontWeight: "700", letterSpacing: -1, color: "#FFFFFF", fontFamily: fonts.heading }}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={{ fontSize: 14, lineHeight: 20, color: "#FFFFFF", opacity: 0.72, fontFamily: fonts.body }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {day ? <DayRing day={day} of={cycleLength} /> : null}
      </View>

      {facts.length ? <View style={{ flexDirection: "row", borderTopWidth: 1, borderColor: "rgba(255,255,255,0.14)", paddingTop: 16 }}>
        {facts.map((fact, i) => (
          <View key={fact.label} style={{ flex: 1, gap: 1, ...(i > 0 ? { borderLeftWidth: 1, borderColor: "rgba(255,255,255,0.14)", paddingLeft: 16 } : { paddingRight: 12 }) }}>
            <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={{ fontSize: 13, lineHeight: 18, color: "#FFFFFF", opacity: 0.72, fontFamily: fonts.body }}>
              {fact.label}
            </Text>
            <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={{ fontSize: 17, lineHeight: 23, fontWeight: "700", letterSpacing: -0.4, color: "#FFFFFF", fontFamily: fonts.body }}>
              {fact.value}
            </Text>
            {fact.detail ? (
              <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={{ fontSize: 13, lineHeight: 18, color: "#FFFFFF", opacity: 0.72, fontFamily: fonts.body }}>
                {fact.detail}
              </Text>
            ) : null}
          </View>
        ))}
      </View> : null}
      {footnote ? (
        <Text style={{ fontSize: 13, lineHeight: 18, color: "#FFFFFF", opacity: 0.72, fontFamily: fonts.body, marginTop: -6 }}>{footnote}</Text>
      ) : null}
    </GradientCard>
  );
}
