import React from "react";
import { Modal, ScrollView, StatusBar, Text, View, useWindowDimensions } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatShortDate, dateFromDayKey, getDateKey } from "../lib/format";
import { MAX_CONTENT_WIDTH } from "../lib/layout";
import { savedTags } from "../lib/voiceCommands";
import type { VoiceDone } from "../hooks/useVoiceChat";
import { AppLockCover } from "./AppLockScreen";
import { Button } from "./Button";
import { EmergencyCallButtons } from "./EmergencyCallButtons";
import { Icon } from "./Icon";
import { fadeIn } from "./motion";
import { PressableScale } from "./PressableScale";
import type { ThemeColors } from "./theme";
import { VoiceOrb, type VoiceStatus } from "./VoiceOrb";

export type { VoiceStatus } from "./VoiceOrb";

interface VoiceModeOverlayProps {
  colors: ThemeColors;
  errorMessage?: string | null;
  fonts: { body: string; heading: string };
  /** Things to try, shown until the first words. */
  examples?: string[];
  level: number;
  onClose: () => void;
  onMicPress: () => void;
  /** Switch to typing. */
  onType?: () => void;
  /** Keep talking from the corner while using the app. */
  onShrink?: () => void;
  onUndo?: () => void;
  status: VoiceStatus;
  /** What the person just said (live caption). */
  transcriptPreview?: string;
  /** What Nura is answering / just answered (live caption). */
  replyPreview?: string;
  /** What that turn really saved. */
  done?: VoiceDone;
  /** The reply is an urgent one: show Call 112 / Tele-MANAS under it. */
  urgent?: boolean;
}

// Voice mode is the brand's deep berry in both themes, always with white text.
const BERRY = "#2B0A1C";
const CORAL = "#FF8A73";
const SOFT_WHITE = "rgba(255,255,255,0.72)";

const STATUS_COPY: Record<VoiceStatus, string> = {
  idle: "Tap Nura to talk",
  listening: "I'm listening",
  processing: "One second",
  thinking: "One second",
  speaking: "Tap to interrupt",
};

function RoundButton({ icon, label, onPress, solid = false }: { icon: string; label: string; onPress: () => void; solid?: boolean }) {
  const size = solid ? 60 : 48;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: solid ? "#fff" : "rgba(255,255,255,0.12)" }}
    >
      <Icon set="ion" name={icon} size={solid ? 26 : 22} color={solid ? BERRY : "#fff"} />
    </PressableScale>
  );
}

/** The saved values as tags with Undo: proof of what was written, not just a spoken "done". */
function DoneCard({ done, fonts, onUndo }: { done: VoiceDone; fonts: { body: string }; onUndo?: () => void }) {
  const tags = savedTags(done.saved ?? {});
  if (!tags.length) return null;
  const otherDay = done.dateKey && done.dateKey !== getDateKey(new Date()) ? done.dateKey : null;
  return (
    <Animated.View entering={fadeIn} style={{ alignItems: "center", gap: 14, marginTop: 20 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
        {tags.map((tag, index) => (
          <View key={`${tag.text}-${index}`} style={{ flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%", borderRadius: 999, paddingVertical: 7, paddingHorizontal: 13, backgroundColor: "rgba(255,255,255,0.12)" }}>
            <Icon set="ion" name="checkmark" size={14} color={CORAL} />
            <Text userText={tag.own} numberOfLines={1} style={{ flexShrink: 1, color: "#fff", fontSize: 14, fontWeight: "700", fontFamily: fonts.body }}>
              {tag.text}
            </Text>
          </View>
        ))}
      </View>
      {otherDay ? (
        <Text style={{ color: SOFT_WHITE, fontSize: 13.5, fontWeight: "600", fontFamily: fonts.body }}>
          {`Saved for ${formatShortDate(dateFromDayKey(otherDay))}`}
        </Text>
      ) : null}
      {done.canUndo && onUndo ? <Button label="Undo" icon="arrow-undo-outline" variant="lightGhost" size="sm" onPress={onUndo} /> : null}
    </Animated.View>
  );
}

export function VoiceModeOverlay({
  errorMessage,
  examples,
  fonts,
  level,
  onClose,
  onMicPress,
  onShrink,
  onType,
  onUndo,
  status,
  transcriptPreview,
  replyPreview,
  done,
  urgent = false,
}: VoiceModeOverlayProps) {
  const { width, height } = useWindowDimensions();
  const orbSize = Math.min(width * 0.36, height * 0.19, 160);
  const isFresh = !transcriptPreview && !replyPreview;

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: BERRY }}>
        <View style={{ flex: 1, width: "100%", maxWidth: MAX_CONTENT_WIDTH, alignSelf: "center", paddingHorizontal: 24 }}>
          <View style={{ alignItems: "center", paddingTop: height < 700 ? 12 : 36 }}>
            <VoiceOrb level={level} onPress={onMicPress} size={orbSize} status={status} />
            <Text accessibilityLiveRegion="polite" style={{ color: status === "listening" ? CORAL : SOFT_WHITE, fontSize: 15, fontWeight: "700", fontFamily: fonts.body, marginTop: 6 }}>
              {STATUS_COPY[status]}
            </Text>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: "center", paddingTop: 24, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            {/* First, above the words: calling must never need a scroll. */}
            {urgent ? <EmergencyCallButtons style={{ marginBottom: 20, justifyContent: "center" }} /> : null}
            {errorMessage ? (
              <Text style={{ color: "#fff", fontSize: 16, lineHeight: 23, fontWeight: "600", textAlign: "center", fontFamily: fonts.body }}>{errorMessage}</Text>
            ) : isFresh && examples?.length ? (
              <View style={{ alignItems: "center", gap: 10 }}>
                <Text style={{ color: SOFT_WHITE, fontSize: 14, fontFamily: fonts.body }}>Try saying</Text>
                {examples.map((example) => (
                  <Text key={example} style={{ color: "#fff", fontSize: 18, lineHeight: 26, fontWeight: "700", textAlign: "center", fontFamily: fonts.heading }}>
                    {example}
                  </Text>
                ))}
              </View>
            ) : (
              <>
                {transcriptPreview ? (
                  <Text userText numberOfLines={3} style={{ color: SOFT_WHITE, fontSize: 15, lineHeight: 22, textAlign: "center", fontFamily: fonts.body }}>
                    {transcriptPreview}
                  </Text>
                ) : null}
                {replyPreview ? (
                  <Text userText style={{ color: "#fff", fontSize: replyPreview.length > 180 ? 17 : 20, lineHeight: replyPreview.length > 180 ? 26 : 30, fontWeight: "700", textAlign: "center", fontFamily: fonts.heading, marginTop: 12 }}>
                    {replyPreview}
                  </Text>
                ) : null}
                {done ? <DoneCard done={done} fonts={fonts} onUndo={onUndo} /> : null}
              </>
            )}
          </ScrollView>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 28, paddingTop: 8, paddingBottom: 20 }}>
            {onType ? <RoundButton icon="keypad-outline" label="Type instead" onPress={onType} /> : null}
            <RoundButton icon="close" label="End voice mode" onPress={onClose} solid />
            {onShrink ? <RoundButton icon="contract-outline" label="Keep Nura in the corner" onPress={onShrink} /> : null}
          </View>
        </View>
      </SafeAreaView>
      <AppLockCover />
    </Modal>
  );
}
