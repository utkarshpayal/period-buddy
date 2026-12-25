import React from "react";
import { Text, View } from "react-native";
import { useCommunityIdentity } from "../../hooks/useCommunityIdentity";
import { alert } from "../../lib/alert";
import Pressable from "../PressableFeedback";
import { useTheme } from "../theme";
import { MemberAvatar } from "./MemberAvatar";

/**
 * Who this post or reply will show, right where it's written. Tapping switches
 * just this one; showing a name while anonymous mode is on asks first, since
 * that turns the mode off.
 */
export function PostingAs({
  anonymous,
  onChange,
  size = 28,
}: {
  anonymous: boolean;
  onChange: (anonymous: boolean) => void;
  size?: number;
}) {
  const { colors, fonts } = useTheme();
  const { firstName, anonymousMode, setAnonymousMode, saving } = useCommunityIdentity();
  const hidden = anonymous || anonymousMode || !firstName;

  function toggle() {
    if (!hidden) return onChange(true);
    if (!firstName) {
      alert("Add your first name", "You can add it in Profile, under Edit profile.");
      return;
    }
    if (!anonymousMode) return onChange(false);
    alert(
      "Show your first name?",
      "This turns off anonymous mode. Posts you already made stay anonymous.",
      [
        { text: "Stay anonymous", style: "cancel" },
        {
          text: "Show my name",
          onPress: async () => {
            if (await setAnonymousMode(false)) onChange(false);
          },
        },
      ],
    );
  }

  return (
    <Pressable
      onPress={toggle}
      disabled={saving}
      hitSlop={{ top: 10, bottom: 10 }}
      accessibilityRole="button"
      accessibilityLabel={hidden ? "Posting anonymously. Tap to show your name" : "Posting with your name. Tap to post anonymously"}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", opacity: pressed || saving ? 0.6 : 1 })}
    >
      <MemberAvatar name={hidden ? null : firstName} size={size} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
        <Text userText={!hidden} numberOfLines={1} style={{ flexShrink: 1, fontSize: 13.5, fontWeight: "700", color: colors.foreground, fontFamily: fonts.body }}>
          {hidden ? "Anonymous member" : firstName}
        </Text>
        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primaryDark, fontFamily: fonts.body }}>
          {hidden ? "Show my name" : "Hide my name"}
        </Text>
      </View>
    </Pressable>
  );
}
