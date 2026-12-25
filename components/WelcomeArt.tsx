import React, { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { Icon } from "./Icon";
import { NuraAvatar } from "./NuraAvatar";
import { NuraMark } from "./NuraMark";
import { useTheme } from "./theme";

const DAYS = 29;
const PINK = "#F2A0B4";
const LAVENDER = "#B7A2F2";
const CORAL = "#FF8A73";
const BERRY = "#2B0A1C";
/** Where today sits on the first slide and on the prediction slide (day 25 of 29: 5 days to go). */
const TODAY = [11, 25];

const isPeriod = (day: number) => day <= 5;
const isFertile = (day: number) => day >= 11 && day <= 16;

/**
 * The welcome screen's one picture, on berry: a cycle as a wheel of days that
 * stays put while the slides move. `progress` is the pager's position (0–2):
 * the logo sits in the middle first, then today travels round and the middle
 * says when the period is due, then the wheel steps back for a Nura exchange.
 */
export function WelcomeArt({ progress, index, width, height }: { progress: SharedValue<number>; index: number; width: number; height: number }) {
  const reduceMotion = useReducedMotion();
  const size = Math.max(180, Math.min(width - 48, height - 20, 380));
  const intro = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (!reduceMotion) intro.value = withDelay(150, withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }));
  }, [intro, reduceMotion]);

  const wheel = useAnimatedStyle(() => ({
    opacity: Math.min(1, intro.value * 2) * interpolate(progress.value, [1, 2], [1, 0.28], Extrapolation.CLAMP),
    transform: [
      { scale: (0.9 + intro.value * 0.1) * interpolate(progress.value, [1, 2], [1, 1.16], Extrapolation.CLAMP) },
      { rotate: `${(1 - intro.value) * -50}deg` },
    ],
  }));
  const today = useAnimatedStyle(() => {
    const day = interpolate(progress.value, [0, 1], TODAY, Extrapolation.CLAMP) * intro.value;
    return { transform: [{ rotate: `${(Math.max(0, day - 1) / DAYS) * 360}deg` }] };
  });
  const mark = useAnimatedStyle(() => {
    const here = interpolate(progress.value, [0, 0.5], [1, 0], Extrapolation.CLAMP);
    return { opacity: here * intro.value, transform: [{ scale: 0.8 + 0.2 * here * intro.value }] };
  });
  const due = useAnimatedStyle(() => {
    const here = interpolate(progress.value, [0.45, 1, 1.5], [0, 1, 0], Extrapolation.CLAMP);
    return { opacity: here, transform: [{ scale: 0.9 + 0.1 * here }] };
  });

  // Dots keep their gaps on small phones.
  const dot = size * 0.0265;
  const marker = Math.round(size * 0.1);
  const r = (size - marker) / 2;
  const middle = { position: "absolute", alignItems: "center", justifyContent: "center" } as const;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width, height, alignItems: "center", justifyContent: "center", overflow: "hidden" }}
    >
      <Animated.View style={[{ width: size, height: size }, wheel]}>
        <Svg width={size} height={size}>
          {Array.from({ length: DAYS }, (_, i) => {
            const angle = (i / DAYS) * 2 * Math.PI - Math.PI / 2;
            const day = i + 1;
            const marked = isPeriod(day) || isFertile(day);
            return (
              <Circle
                key={day}
                cx={size / 2 + r * Math.cos(angle)}
                cy={size / 2 + r * Math.sin(angle)}
                r={marked ? dot : dot * 0.55}
                fill={isPeriod(day) ? PINK : isFertile(day) ? LAVENDER : "rgba(255,255,255,0.26)"}
              />
            );
          })}
        </Svg>
        <Animated.View style={[{ position: "absolute", width: size, height: size, alignItems: "center" }, today]}>
          <View style={{ width: marker, height: marker, borderRadius: marker / 2, backgroundColor: CORAL, borderWidth: Math.round(marker * 0.15), borderColor: BERRY }} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[middle, mark]}>
        <NuraMark size={size * 0.42} onBerry />
      </Animated.View>
      <Animated.View style={[middle, due]}>
        <Due size={size} />
      </Animated.View>
      <View style={[middle, { width: Math.min(width - 56, 330) }]}>
        <Care active={index === 2} short={height < 260} />
      </View>
    </View>
  );
}

function Due({ size }: { size: number }) {
  const { fonts } = useTheme();
  const big = Math.round(size * 0.17);
  const key = (color: string, label: string) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text maxFontSizeMultiplier={1.1} style={{ color: "#FFFFFF", opacity: 0.8, fontSize: 13, fontFamily: fonts.body }}>{label}</Text>
    </View>
  );
  return (
    <>
      <Text maxFontSizeMultiplier={1.1} style={{ color: "#FFFFFF", opacity: 0.76, fontSize: 16, fontFamily: fonts.body }}>Period in</Text>
      <Text maxFontSizeMultiplier={1.05} style={{ color: "#FFFFFF", fontSize: big, lineHeight: Math.round(big * 1.18), fontWeight: "700", letterSpacing: -2.2, fontFamily: fonts.heading }}>5 days</Text>
      <View style={{ flexDirection: "row", gap: 14, marginTop: 10 }}>
        {size > 260 ? key(CORAL, "Today") : null}
        {key(PINK, "Period")}
        {key(LAVENDER, "Fertile")}
      </View>
    </>
  );
}

/** A question, Nura's answer and the way to a doctor, arriving one after the other. */
function Care({ active, short }: { active: boolean; /** Small phones: just the exchange. */ short: boolean }) {
  const { fonts } = useTheme();
  const text = { fontSize: 15, lineHeight: 22, color: "#FFFFFF", fontFamily: fonts.body } as const;
  return (
    <View style={{ alignSelf: "stretch", gap: 12 }}>
      <Arrive active={active} order={0} style={{ alignSelf: "flex-end", maxWidth: 236, backgroundColor: "#C2416F", borderRadius: 22, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Text maxFontSizeMultiplier={1.1} style={text}>Why am I so tired before my period?</Text>
      </Arrive>
      <Arrive active={active} order={1} style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
        <NuraAvatar size={38} />
        <View style={{ flexShrink: 1, backgroundColor: "#4A2A3B", borderRadius: 22, borderBottomLeftRadius: 6, paddingHorizontal: 16, paddingVertical: 12 }}>
          <Text maxFontSizeMultiplier={1.1} style={text}>Hormones drop in these days, so lower energy is common.</Text>
        </View>
      </Arrive>
      {short ? null : (
      <Arrive active={active} order={2} style={{ marginLeft: 48, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#FFFFFF", borderRadius: 20, borderCurve: "continuous", padding: 12 }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: "#FAEAF0" }}>
          <Icon set="ion" name="videocam-outline" size={19} color="#A8345E" />
        </View>
        <View style={{ flex: 1 }}>
          <Text maxFontSizeMultiplier={1.1} style={{ fontSize: 14.5, lineHeight: 20, fontWeight: "700", color: BERRY, fontFamily: fonts.heading }}>Talk to a gynaecologist</Text>
          <Text maxFontSizeMultiplier={1.1} style={{ fontSize: 13, lineHeight: 18, color: "#76616C", fontFamily: fonts.body }}>Private video call</Text>
        </View>
      </Arrive>
      )}
    </View>
  );
}

function Arrive({ active, order, style, children }: { active: boolean; order: number; style: object; children: React.ReactNode }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = active
      ? withDelay(150 + order * 420, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }))
      : withTiming(0, { duration: 160 });
  }, [active, order, t]);
  const arrive = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (1 - t.value) * 18 }] }));
  return <Animated.View style={[style, arrive]}>{children}</Animated.View>;
}
