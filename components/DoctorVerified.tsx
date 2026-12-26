import React from "react";
import { Linking, Text, TouchableOpacity, View } from "react-native";
import type { Doctor } from "../lib/api";
import { NMC_REGISTER_URL, verificationFacts } from "../lib/doctorVerification";
import { Icon } from "./Icon";
import { useTheme } from "./theme";

/** Small "Verified" pill; nothing for a doctor whose registration wasn't checked. */
export function VerifiedPill({ doctor }: { doctor: Doctor }) {
  const { colors, fonts } = useTheme();
  if (!verificationFacts(doctor)) return null;
  return (
    <View className="flex-row items-center rounded-full" style={{ gap: 4, backgroundColor: colors.successLight, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Icon set="mci" name="check-decagram" size={13} color={colors.success} />
      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.success, fontFamily: fonts.body }}>Verified</Text>
    </View>
  );
}

/** The registration behind the badge, with a link to check it on the register. */
export function VerificationCard({ doctor }: { doctor: Doctor }) {
  const { colors, fonts } = useTheme();
  const facts = verificationFacts(doctor);
  if (!facts) return null;
  return (
    <View className="mt-6" style={{ backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous", padding: 16 }}>
      <View className="flex-row items-center" style={{ gap: 12, marginBottom: 8 }}>
        <View className="items-center justify-center" style={{ width: 42, height: 42, borderRadius: 14, borderCurve: "continuous", backgroundColor: colors.successLight }}>
          <Icon set="mci" name="check-decagram" size={22} color={colors.success} />
        </View>
        <View className="flex-1">
          <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground, fontFamily: fonts.heading }}>Registration verified</Text>
          <Text style={{ fontSize: 13, lineHeight: 18, color: colors.mutedText, fontFamily: fonts.body }}>{facts.source}</Text>
        </View>
      </View>
      {facts.rows.map((row) => (
        <View key={row.label} className="flex-row justify-between" style={{ gap: 16, borderTopWidth: 1, borderTopColor: colors.track, paddingVertical: 10 }}>
          <Text style={{ fontSize: 13, lineHeight: 20, color: colors.mutedText, fontFamily: fonts.body }}>{row.label}</Text>
          <Text className="flex-1 text-right" style={{ fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.foreground, fontFamily: fonts.body }}>{row.value}</Text>
        </View>
      ))}
      <TouchableOpacity
        accessibilityRole="link"
        hitSlop={{ top: 6, bottom: 6 }}
        onPress={() => Linking.openURL(NMC_REGISTER_URL).catch(() => undefined)}
        className="flex-row items-center"
        style={{ gap: 6, minHeight: 36, borderTopWidth: 1, borderTopColor: colors.track, paddingTop: 10 }}
      >
        <Text style={{ flexShrink: 1, fontSize: 14, fontWeight: "700", color: colors.primary, fontFamily: fonts.body }}>Look them up on the NMC register</Text>
        <Icon set="feather" name="external-link" size={14} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );
}
