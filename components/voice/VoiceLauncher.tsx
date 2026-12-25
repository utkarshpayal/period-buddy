import { usePathname } from "expo-router";
import React from "react";
import { View } from "react-native";
import { useOpenVoice } from "../../hooks/useOpenVoice";
import { useAuth } from "../auth-context";
import { NuraAvatar } from "../NuraAvatar";
import { PressableScale } from "../PressableScale";
import { useTheme } from "../theme";
import { getShadow } from "../ui-tokens";
import { CornerSpot, FACE } from "./CornerSpot";
import { useVoiceAssistant } from "./VoiceAssistant";

/** The tab screens. The partner's Chat is left out: Nura would sit on its send button. */
const SHOWN_ON = new Set(["/home", "/tracker", "/community", "/care", "/profile", "/overview", "/forum", "/account"]);

/** Nura resting in the bottom corner of the tab screens: tap and she listens right there. */
export function VoiceLauncher() {
  const pathname = usePathname();
  const { token, user } = useAuth();
  const { colors, isDark } = useTheme();
  const { isOpen } = useVoiceAssistant();
  const openVoice = useOpenVoice();

  const settingUp = user?.isProfileComplete === false && user.partnerRole !== "viewer";
  if (isOpen || !token || settingUp || !SHOWN_ON.has(pathname)) return null;

  return (
    <CornerSpot pathname={pathname}>
      <PressableScale onPress={() => void openVoice("corner")} accessibilityRole="button" accessibilityLabel="Talk to Nura">
        <View style={{ width: FACE, height: FACE, borderRadius: FACE / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, ...getShadow(colors, isDark) }}>
          <NuraAvatar size={FACE - 6} />
        </View>
      </PressableScale>
    </CornerSpot>
  );
}
