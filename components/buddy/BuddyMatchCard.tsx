import { Feather } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";
import Animated, { FadeInDown, LinearTransition, useReducedMotion } from "react-native-reanimated";
import { matchStrength, phaseKeyOf, PHASE_LABELS, type BuddyCandidate, type BuddyPhaseKey } from "../../lib/buddyMatch";
import PressableFeedback from "../PressableFeedback";
import { useTheme, type ThemeColors } from "../theme";
import { getShadow } from "../ui-tokens";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { motion } from "../motion";

/** Solid + pale colour per cycle phase (same family the tracker uses). */
export function phaseTint(phase: BuddyPhaseKey, colors: ThemeColors) {
  switch (phase) {
    case "period":
      return { color: colors.rose, light: colors.roseLight };
    case "follicular":
      return { color: colors.coralText, light: colors.coralLight };
    case "ovulation":
      return { color: colors.lavender, light: colors.lavenderLight };
    case "luteal":
      return { color: colors.gold, light: colors.goldLight };
    default:
      return { color: colors.primaryDark, light: colors.primaryLight };
  }
}

type Status = "available" | "active" | "locked";

/**
 * One Period Buddy match in the discovery list, kept to one line of detail:
 * who, match % and phase, and one action (Invite, or nothing while you already
 * have a buddy). Tap the card to see why you match.
 */
export function BuddyMatchCard({
  buddy,
  avatarSeed,
  index,
  status,
  expanded,
  onToggle,
  onInvite,
  onOpenChat,
}: {
  buddy: BuddyCandidate;
  avatarSeed: string;
  /** Position in the list, for a short staggered entrance. */
  index: number;
  status: Status;
  expanded: boolean;
  onToggle: () => void;
  onInvite: () => void;
  onOpenChat: () => void;
}) {
  const { colors, fonts, isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const phase = phaseKeyOf(buddy.cyclePhase);
  const tint = phaseTint(phase, colors);
  const strength = matchStrength(buddy.compatibility);
  const strengthColor =
    strength.tier === "great" ? colors.success : strength.tier === "good" ? colors.primary : colors.mutedText;
  const score = Math.max(0, Math.min(100, Math.round(buddy.compatibility)));
  const isActive = status === "active";
  // The server sends 28 minus the gap between the two cycle lengths.
  const cycleGap = Math.max(0, 28 - buddy.cycleOverlapDays);

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.delay(Math.min(index, 8) * 45).duration(motion.duration.slow)}
      layout={reduceMotion ? undefined : LinearTransition.duration(200)}
    >
      <PressableFeedback
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${buddy.name}, ${PHASE_LABELS[phase]} phase, ${score}% match`}
        accessibilityHint={expanded ? "Hides details" : "Shows why you match"}
        accessibilityState={{ expanded }}
        style={({ pressed }) => ({
          borderRadius: 24,
          borderWidth: isActive ? 1.5 : 0,
          borderColor: isActive ? colors.primary : colors.border,
          backgroundColor: colors.surface,
          padding: 14,
          transform: [{ scale: pressed ? 0.985 : 1 }],
          ...getShadow(colors, isDark),
        })}
      >
        {/* Identity + score */}
        <View className="flex-row items-center" style={{ gap: 12 }}>
          <View
            className="h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: tint.light }}
          >
            <Text style={{ fontSize: 15, fontWeight: "800", color: tint.color, fontFamily: fonts.heading }}>
              {avatarSeed}
            </Text>
          </View>

          <View className="flex-1">
            <View className="flex-row items-center" style={{ gap: 6 }}>
              <Text
                userText
                numberOfLines={2}
                style={{ flexShrink: 1, fontSize: 15, fontWeight: "800", color: colors.foreground, fontFamily: fonts.heading }}
              >
                {buddy.name}
              </Text>
              {isActive && (
                <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: colors.successLight }}>
                  <Text style={{ fontSize: 11.5, fontWeight: "800", color: colors.success, fontFamily: fonts.body }}>
                    Your buddy
                  </Text>
                </View>
              )}
            </View>
            <Text numberOfLines={2} style={{ marginTop: 2, fontSize: 13, lineHeight: 18, color: colors.mutedText, fontFamily: fonts.body }}>
              <Text style={{ fontWeight: "800", color: strengthColor }}>{`${score}% match`}</Text>
              {phase === "unknown" ? null : (
                <>
                  {" · "}
                  <Text>{PHASE_LABELS[phase]}</Text>
                </>
              )}
            </Text>
          </View>

          {status === "active" ? (
            <Button label="Open chat" size="sm" onPress={onOpenChat} accessibilityLabel={`Open chat with ${buddy.name}`} />
          ) : status === "available" ? (
            <Button label="Invite" size="sm" variant="tonal" onPress={onInvite} accessibilityLabel={`Invite ${buddy.name}`} />
          ) : null}
          <Icon set="feather" name={expanded ? "chevron-up" : "chevron-down"} size={16} color={colors.mutedText} />
        </View>

        {/* Why you match (tap the card) */}
        {expanded && (
          <View className="mt-3.5 rounded-2xl p-3.5" style={{ backgroundColor: colors.surfaceSoft, gap: 8 }}>
            <Reason icon="calendar" text={cycleGap === 0 ? "Your cycles are the same length." : `Your cycle lengths are ${cycleGap} ${cycleGap === 1 ? "day" : "days"} apart.`} />
            {phase === "unknown" ? null : <Reason icon="moon" text={`${buddy.name.split(" ")[0]} is in the ${PHASE_LABELS[phase].toLowerCase()} phase right now.`} />}
            {buddy.similarities.length > 0 && (
              <Reason icon="heart" text={`You both: ${buddy.similarities.join(", ")}.`} />
            )}
          </View>
        )}
      </PressableFeedback>
    </Animated.View>
  );
}

function Reason({ icon, text }: { icon: React.ComponentProps<typeof Feather>["name"]; text: string }) {
  const { colors, fonts } = useTheme();
  return (
    <View className="flex-row items-start" style={{ gap: 8 }}>
      <Icon set="feather" name={icon} size={14} color={colors.primary} style={{ marginTop: 2 }} />
      <Text style={{ flex: 1, fontSize: 13, lineHeight: 19, color: colors.foreground, fontFamily: fonts.body }}>{text}</Text>
    </View>
  );
}
