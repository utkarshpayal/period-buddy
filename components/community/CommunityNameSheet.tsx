import React from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCommunityIdentity } from "../../hooks/useCommunityIdentity";
import { BottomSheet } from "../BottomSheet";
import { Icon } from "../Icon";
import { PressableScale } from "../PressableScale";
import { useTheme } from "../theme";
import { getShadow } from "../ui-tokens";
import { MemberAvatar } from "./MemberAvatar";

/** Profile → Name in Community: two choices, each drawn the way a post will look. */
export function CommunityNameSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, isDark, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const { firstName, anonymousMode, setAnonymousMode, saving } = useCommunityIdentity();

  const option = (anonymous: boolean, note: string) => {
    const selected = anonymousMode === anonymous;
    const disabled = !anonymous && !firstName;
    return (
      <PressableScale
        key={String(anonymous)}
        disabled={disabled || saving}
        onPress={() => {
          if (!selected) void setAnonymousMode(anonymous);
        }}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled }}
        accessibilityLabel={anonymous ? "Anonymous member" : firstName ?? "My first name"}
        style={[
          { backgroundColor: colors.surface, borderRadius: 20, borderCurve: "continuous", padding: 16, opacity: disabled ? 0.55 : 1 },
          selected ? { borderWidth: 2, borderColor: colors.primary, padding: 14 } : getShadow(colors, isDark),
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <MemberAvatar name={anonymous ? null : firstName ?? "N"} />
          <Text userText={!anonymous && Boolean(firstName)} numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "800", color: colors.foreground, fontFamily: fonts.body }}>
            {anonymous ? "Anonymous member" : firstName ?? "My first name"}
          </Text>
          <Icon set="ion" name={selected ? "checkmark-circle" : "ellipse-outline"} size={24} color={selected ? colors.primary : colors.border} />
        </View>
        <Text style={{ marginTop: 10, fontSize: 13.5, lineHeight: 20, color: colors.mutedText, fontFamily: fonts.body }}>{note}</Text>
      </PressableScale>
    );
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} style={{ paddingHorizontal: 24 }}>
      <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: "800", letterSpacing: -0.5, color: colors.foreground, fontFamily: fonts.heading }}>
        Your name in Community
      </Text>
      <Text style={{ marginTop: 4, marginBottom: 18, fontSize: 14, lineHeight: 20, color: colors.mutedText, fontFamily: fonts.body }}>
        What other members see on your posts and replies.
      </Text>
      <View accessibilityRole="radiogroup" style={{ gap: 12, paddingBottom: insets.bottom + 20 }}>
        {option(true, "Nobody sees your name, not even on older posts.")}
        {option(
          false,
          firstName
            ? "New posts show your first name only. You can still hide it on any post."
            : "Add your first name in Edit profile to use this.",
        )}
      </View>
    </BottomSheet>
  );
}
