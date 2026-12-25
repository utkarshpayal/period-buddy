import React from "react";
import { Text, View } from "react-native";
import { GreetingHeader } from "../GreetingHeader";
import { Icon } from "../Icon";
import { useTheme } from "../theme";
import { getShadow } from "../ui-tokens";

const STREAK_WIDTH = 60;

/** The owner Home's header, plus the owner's streak. */
export function OverviewHeader({
  firstName,
  photo,
  streakCount,
  unreadCount,
  onOpenProfile,
  onOpenNotifications,
}: {
  firstName?: string;
  photo?: string | null;
  streakCount?: number;
  unreadCount: number;
  onOpenProfile: () => void;
  onOpenNotifications: () => void;
}) {
  const { colors, fonts, isDark } = useTheme();
  const showStreak = typeof streakCount === "number" && streakCount > 0;
  return (
    <GreetingHeader
      firstName={firstName}
      photo={photo}
      unread={unreadCount > 0}
      onOpenProfile={onOpenProfile}
      onOpenNotifications={onOpenNotifications}
      accessoryWidth={STREAK_WIDTH}
      accessory={
        showStreak ? (
          <View
            accessible
            accessibilityLabel={`${streakCount} day streak`}
            style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.surface, ...getShadow(colors, isDark) }}
          >
            <Icon set="ion" name="flame" size={14} color={colors.primary} />
            <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"], color: colors.foreground, fontFamily: fonts.body }}>
              {streakCount}
            </Text>
          </View>
        ) : null
      }
    />
  );
}
