import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { NuraAvatar } from "./NuraAvatar";
import { PressableScale } from "./PressableScale";

export type VoiceStatus = "idle" | "listening" | "processing" | "thinking" | "speaking";

const CORAL = "255,138,115";
const RING_COUNT = 3;

const ACTION_LABEL: Record<VoiceStatus, string> = {
  idle: "Start talking",
  listening: "Send what I said",
  processing: "Nura is listening back",
  thinking: "Nura is thinking",
  speaking: "Interrupt Nura",
};

/** One flat ring: grows with the voice while listening, ripples out while Nura speaks. */
function Ring({ index, level, ripple, size }: { index: number; level: SharedValue<number>; ripple: SharedValue<number>; size: number }) {
  const style = useAnimatedStyle(() => {
    const wave = Math.max(0, Math.sin((ripple.value - index * 0.18) * Math.PI * 2)) * 0.09;
    return { transform: [{ scale: 1 + wave + level.value * (0.16 + index * 0.1) }] };
  });
  const diameter = size * (1.24 + index * 0.26);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", width: diameter, height: diameter, borderRadius: diameter / 2, backgroundColor: `rgba(${CORAL},${0.2 - index * 0.055})` },
        style,
      ]}
    />
  );
}

/**
 * Nura's face with flat coral rings, voice mode's one control: tap to talk,
 * to send early, or to interrupt. The rings follow the mic level while
 * listening and ripple while thinking or speaking; still under reduced motion.
 */
export function VoiceOrb({ level, label, onPress, size, status }: { level: number; label?: string; onPress: () => void; size: number; status: VoiceStatus }) {
  const reducedMotion = useReducedMotion();
  const levelShared = useSharedValue(0);
  const ripple = useSharedValue(0);
  const busy = status === "processing" || status === "thinking";
  const rippling = busy || status === "speaking";

  useEffect(() => {
    levelShared.value = withTiming(status === "listening" && !reducedMotion ? level : 0, { duration: 110, easing: Easing.out(Easing.quad) });
  }, [level, levelShared, reducedMotion, status]);

  useEffect(() => {
    cancelAnimation(ripple);
    if (rippling && !reducedMotion) {
      ripple.value = 0;
      ripple.value = withDelay(60, withRepeat(withTiming(1, { duration: busy ? 2200 : 1300, easing: Easing.linear }), -1, false));
    } else {
      ripple.value = withTiming(0, { duration: 220 });
    }
    return () => cancelAnimation(ripple);
  }, [busy, reducedMotion, ripple, rippling]);

  const box = size * 1.9;
  return (
    <View pointerEvents="box-none" style={{ width: box, height: box, alignItems: "center", justifyContent: "center" }}>
      {Array.from({ length: RING_COUNT }, (_, i) => RING_COUNT - 1 - i).map((index) => (
        <Ring key={index} index={index} level={levelShared} ripple={ripple} size={size} />
      ))}
      <PressableScale accessibilityRole="button" accessibilityLabel={label ?? ACTION_LABEL[status]} disabled={busy && !label} onPress={onPress} style={{ borderRadius: size / 2 }}>
        <NuraAvatar size={size} />
      </PressableScale>
    </View>
  );
}
