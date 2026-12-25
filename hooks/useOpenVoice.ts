import { requestRecordingPermissionsAsync } from "expo-audio";
import { useRouter } from "expo-router";
import { useCallback, useRef } from "react";
import { guardRoute } from "../lib/launchGuard";
import { showPermissionModal } from "../lib/modal-host";
import { useVoiceAssistant, type VoiceView } from "../components/voice/VoiceAssistant";
import { useSubscriptionAccess } from "./useSubscriptionAccess";

/**
 * Opens the voice assistant in one tap (VoiceLauncher in the corner, "Talk instead").
 * The mic permission comes first: Android can crash if recording starts
 * without it. A second tap while the permission prompt is up does nothing.
 * Without Nura AI access it opens the Nura AI home, which shows the plans.
 */
export function useOpenVoice() {
  const router = useRouter();
  const { openAssistant } = useVoiceAssistant();
  const openingRef = useRef(false);
  const { hasAccess } = useSubscriptionAccess();
  const locked = !hasAccess("ai_assistant");

  return useCallback(async (view: VoiceView = "full") => {
    if (openingRef.current || guardRoute("/(app)/qa")) return;
    if (locked) {
      router.push("/(app)/qa-history");
      return;
    }
    openingRef.current = true;
    try {
      const { granted } = await requestRecordingPermissionsAsync().catch(() => ({ granted: false }));
      if (granted) {
        openAssistant(view);
      } else {
        showPermissionModal({
          title: "Microphone access needed",
          message: "Enable microphone access in Settings to talk with Nura.",
          icon: "mic-outline",
        });
      }
    } finally {
      openingRef.current = false;
    }
  }, [locked, openAssistant, router]);
}
