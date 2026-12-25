import React from "react";
import { Text, View } from "react-native";
import { Icon } from "../Icon";
import { useTheme } from "../theme";

/** A member's circle: their initial when they post by name, a plain figure when anonymous. */
export function MemberAvatar({ name, size = 40 }: { name?: string | null; size?: number }) {
  const { colors, fonts } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.primaryLight,
      }}
    >
      {name ? (
        <Text userText style={{ fontSize: size * 0.4, fontWeight: "800", color: colors.primaryDark, fontFamily: fonts.heading }}>
          {name.charAt(0).toUpperCase()}
        </Text>
      ) : (
        <Icon set="ion" name="person-outline" size={size * 0.45} color={colors.primaryDark} />
      )}
    </View>
  );
}
