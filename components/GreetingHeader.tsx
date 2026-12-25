import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useContentWidth } from "../lib/layout";
import Avatar from "./Avatar";
import { HeaderIconButton } from "./ScreenHeader";
import { useTheme } from "./theme";

const AVATAR = 44;
const BELL = 44;
const GAP = 12;
const GUTTER = 24;
const NAME_SIZE = 22;
const NAME_MIN = 14;
/** Average width of a bold Manrope letter, as a share of the font size. */
const LETTER = 0.58;

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * The top of both home screens (owner and partner): photo, a quiet greeting
 * and the name on its own line, so the greeting never squeezes it. A long
 * name gets smaller, then wraps; it is never cut off.
 */
export function GreetingHeader({
  firstName,
  lastName,
  photo,
  unread,
  onOpenProfile,
  onOpenNotifications,
  accessory,
  accessoryWidth = 0,
}: {
  firstName?: string;
  lastName?: string;
  photo?: string | null;
  unread: boolean;
  onOpenProfile: () => void;
  onOpenNotifications: () => void;
  /** Something small before the bell, e.g. the streak pill; give its width too. */
  accessory?: React.ReactNode;
  accessoryWidth?: number;
}) {
  const { colors, fonts } = useTheme();
  const name = firstName?.trim() || "Welcome";
  const room = useContentWidth() - GUTTER * 2 - AVATAR - BELL - GAP * 2 - (accessory ? accessoryWidth + GAP : 0);
  const size = Math.max(NAME_MIN, Math.min(NAME_SIZE, Math.floor(room / (name.length * LETTER))));

  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", gap: GAP, paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 8, backgroundColor: colors.background }}
    >
      <TouchableOpacity onPress={onOpenProfile} accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={2}>
        <Avatar
          uri={photo ?? undefined}
          name={[firstName, lastName].filter(Boolean).join(" ")}
          size={AVATAR}
          backgroundColor={colors.primaryLight}
          textColor={colors.primaryDark}
          fontFamily={fonts.heading}
        />
      </TouchableOpacity>
      <View style={{ flex: 1, minWidth: 0 }} accessible accessibilityRole="header">
        <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 13, lineHeight: 18, color: colors.mutedText, fontFamily: fonts.body }}>
          {greetingFor(new Date().getHours())}
        </Text>
        <Text userText
          numberOfLines={2}
          maxFontSizeMultiplier={1.15}
          style={{ fontSize: size, lineHeight: Math.round(size * 1.25), fontWeight: "700", letterSpacing: -0.6, color: colors.foreground, fontFamily: fonts.heading }}
        >
          {name}
        </Text>
      </View>
      {accessory}
      <View>
        <HeaderIconButton
          icon="notifications-outline"
          accessibilityLabel={unread ? "Notifications, unread" : "Notifications"}
          onPress={onOpenNotifications}
        />
        {unread ? (
          <View
            pointerEvents="none"
            style={{ position: "absolute", top: 10, right: 11, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.surface }}
          />
        ) : null}
      </View>
    </View>
  );
}
