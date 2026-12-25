import React from "react";
import { Text, View } from "react-native";
import Avatar from "./Avatar";
import { useTheme } from "./theme";
import { getShadow } from "./ui-tokens";

/**
 * Who someone is, at the top of a page: photo or initials, name, one line
 * under it. Used by Profile, the partner's Account and Partner Sync.
 */
export function IdentityCard({
  name,
  detail,
  detailIsUserText = true,
  photo,
  right,
  children,
}: {
  name: string;
  detail: string;
  /** False when `detail` is our own copy, so it gets translated. */
  detailIsUserText?: boolean;
  photo?: string;
  right?: React.ReactNode;
  /** Below the name, e.g. the stats. */
  children?: React.ReactNode;
}) {
  const { colors, fonts, isDark } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous", paddingHorizontal: 16, paddingVertical: 18, gap: 16, ...getShadow(colors, isDark) }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Avatar
          uri={photo}
          name={name}
          size={68}
          backgroundColor={colors.primaryLight}
          textColor={colors.primaryDark}
          fontFamily={fonts.heading}
          style={{ shadowOpacity: 0, elevation: 0 }}
        />
        <View style={{ flex: 1 }}>
          <Text userText numberOfLines={2} style={{ color: colors.foreground, fontSize: 20, lineHeight: 25, fontWeight: "800", letterSpacing: -0.4, fontFamily: fonts.heading }}>
            {name}
          </Text>
          <Text userText={detailIsUserText} numberOfLines={detailIsUserText ? 1 : 2} style={{ color: colors.mutedText, fontSize: 13, lineHeight: 18, fontFamily: fonts.body, marginTop: 2 }}>
            {detail}
          </Text>
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}
