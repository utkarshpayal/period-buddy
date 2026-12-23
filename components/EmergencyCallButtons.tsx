import React from "react";
import { Linking, View, type StyleProp, type ViewStyle } from "react-native";
import { EMERGENCY_NUMBER, TELE_MANAS_NUMBER } from "../lib/urgentSafety";
import { Button } from "./Button";

/**
 * One-tap Call 112 and Tele-MANAS 14416, under every urgent reply: Nura AI's
 * text chat, voice mode and document chat. An urgent reply says "call 112";
 * this makes that one tap, not a number to remember.
 */
export function EmergencyCallButtons({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: "row", flexWrap: "wrap", gap: 8 }, style]}>
      <Button
        label={`Call ${EMERGENCY_NUMBER}`}
        icon="call"
        variant="danger"
        size="sm"
        onPress={() => Linking.openURL(`tel:${EMERGENCY_NUMBER}`).catch(() => {})}
        accessibilityLabel={`Call ${EMERGENCY_NUMBER}, emergency services`}
      />
      <Button
        label={`Tele-MANAS ${TELE_MANAS_NUMBER}`}
        icon="call"
        variant="secondary"
        size="sm"
        onPress={() => Linking.openURL(`tel:${TELE_MANAS_NUMBER}`).catch(() => {})}
        accessibilityLabel={`Call Tele-MANAS on ${TELE_MANAS_NUMBER}, free mental health helpline`}
      />
    </View>
  );
}
