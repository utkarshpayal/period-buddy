import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import type { VoiceDone } from "../../hooks/useVoiceChat";
import { savedTags } from "../../lib/voiceCommands";
import { EmergencyCallButtons } from "../EmergencyCallButtons";
import { Icon } from "../Icon";
import { fadeIn } from "../motion";
import { VoiceOrb, type VoiceStatus } from "../VoiceOrb";
import { CORNER_GUTTER, CornerSpot, FACE } from "./CornerSpot";

const BERRY = "#2B0A1C";
const CORAL = "#FF8A73";
/** How long a finished reply stays readable once Nura is listening again. */
const LINGER_MS = 6000;
/**
 * The voice assistant in the bottom corner while someone uses the app: Nura's
 * face with the live rings, and a short speech bubble while she has something
 * to say. Tap the face for the full screen (or to talk again once she has
 * stopped listening), drag it anywhere up either side, × to end.
 */
export function VoiceDock({
  done,
  errorMessage,
  fonts,
  level,
  onClose,
  onExpand,
  onMicPress,
  onUndo,
  pathname,
  replyPreview,
  status,
  transcriptPreview,
  urgent,
}: {
  done?: VoiceDone;
  errorMessage?: string | null;
  fonts: { body: string };
  level: number;
  onClose: () => void;
  onExpand: () => void;
  onMicPress: () => void;
  onUndo: () => void;
  pathname: string;
  replyPreview?: string;
  status: VoiceStatus;
  transcriptPreview?: string;
  urgent?: boolean;
}) {
  // The bubble goes a little after she starts listening again, so the helper
  // covers as little of the page as it can.
  const [lingering, setLingering] = useState(true);
  const settled = status === "listening";
  useEffect(() => {
    setLingering(true);
    if (!settled) return;
    const timer = setTimeout(() => setLingering(false), LINGER_MS);
    return () => clearTimeout(timer);
  }, [settled, replyPreview]);

  const paused = status === "idle";
  const thinking = status === "processing" || status === "thinking";
  const said = errorMessage || replyPreview;
  // While she works out a new request, show what she heard, not the last answer.
  const line = paused && !urgent ? errorMessage || "Tap to talk" : said || (thinking ? transcriptPreview : "I'm listening");
  const own = line !== undefined && line === (said || transcriptPreview) && !errorMessage;
  const showBubble = Boolean(line) && (urgent || !settled || lingering);
  const tags = savedTags(done?.saved ?? {});

  return (
    <CornerSpot
      pathname={pathname}
      around={(side, width) => (
        <>
          {showBubble ? (
            <Animated.View
              entering={fadeIn}
              style={{
                position: "absolute",
                bottom: 0,
                [side]: FACE + 16,
                width: Math.min(width - FACE - CORNER_GUTTER * 2 - 24, 270),
                alignItems: side === "right" ? "flex-end" : "flex-start",
              }}
            >
              <View style={{ maxWidth: "100%", borderRadius: 20, [side === "right" ? "borderBottomRightRadius" : "borderBottomLeftRadius"]: 6, backgroundColor: BERRY, paddingVertical: 12, paddingHorizontal: 15, boxShadow: "0px 8px 24px rgba(43,10,28,0.22)" }}>
                <Pressable onPress={paused && !urgent ? onMicPress : onExpand} accessibilityRole="button" accessibilityLabel={paused ? "Talk to Nura" : "Open Nura full screen"}>
                  <Text userText={own} numberOfLines={urgent ? 8 : 4} accessibilityLiveRegion="polite" style={{ color: "#fff", fontSize: 14.5, lineHeight: 21, fontWeight: "600", fontFamily: fonts.body }}>
                    {line}
                  </Text>
                </Pressable>
                {urgent ? <EmergencyCallButtons style={{ marginTop: 10 }} /> : null}
                {done?.canUndo && tags.length && !paused ? (
                  <Pressable onPress={onUndo} accessibilityRole="button" accessibilityLabel="Undo" hitSlop={{ top: 12, bottom: 12, left: 12, right: 24 }} style={{ alignSelf: "flex-start", marginTop: 6 }}>
                    <Text style={{ color: CORAL, fontSize: 14.5, fontWeight: "800", fontFamily: fonts.body }}>Undo</Text>
                  </Pressable>
                ) : null}
              </View>
            </Animated.View>
          ) : null}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="End voice mode"
            hitSlop={{ top: 14, bottom: 6, left: 6, right: 14 }}
            style={{ position: "absolute", top: -14, right: -10, width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: BERRY, borderWidth: 2, borderColor: "#fff" }}
          >
            <Icon set="ion" name="close" size={14} color="#fff" />
          </Pressable>
        </>
      )}
    >
      <VoiceOrb level={level} onPress={paused ? onMicPress : onExpand} label={paused ? "Talk to Nura" : "Open Nura full screen"} size={FACE} status={status} />
    </CornerSpot>
  );
}
