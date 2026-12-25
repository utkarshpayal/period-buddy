import React, { useState } from "react";
import { ScrollView, StatusBar, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppLock } from "../../components/AppLock";
import { alert } from "../../lib/alert";
import { Button } from "../../components/Button";
import { ListGroup, ListRow } from "../../components/ListGroup";
import { ScreenHeader, SectionHeader } from "../../components/ScreenHeader";
import { showToast } from "../../lib/toast";
import { useTheme } from "../../components/theme";
import { getShadow } from "../../components/ui-tokens";
import { Icon } from "../../components/Icon";

export default function AppLockSettings() {
  const { colors, isDark, fonts } = useTheme();
  const { settings, enableLock, disableLock } = useAppLock();

  const [isVerifying, setIsVerifying] = useState(false);

  const handleEnable = async () => {
    setIsVerifying(true);
    let result: Awaited<ReturnType<typeof enableLock>>;
    try {
      result = await enableLock();
    } catch {
      result = { success: false };
    } finally {
      setIsVerifying(false);
    }
    if (!result.success) {
      alert("Couldn't turn on App Lock", result.error ?? "Please try again.");
      return;
    }
    showToast("App Lock is on", { variant: "success" });
  };

  const handleDisable = () => {
    alert(
      "Turn off App Lock?",
      "Anyone with your phone unlocked will be able to open The Nura directly.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Turn Off",
          style: "destructive",
          onPress: () => disableLock(),
        },
      ],
    );
  };

  const isEnabled = settings.enabled;

  return (
    <>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />
      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
        <ScreenHeader title="App Lock" />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 60 }}
          className="flex-1"
        >
          <View style={{ marginHorizontal: 24, marginTop: 12, gap: 28 }}>
            <View style={{ backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous", padding: 20, gap: 18, ...getShadow(colors, isDark) }}>
              <View style={{ width: 56, height: 56, borderRadius: 18, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: isEnabled ? colors.successLight : colors.primaryLight }}>
                <Icon set="ion" name={isEnabled ? "lock-closed" : "lock-open-outline"} size={26} color={isEnabled ? colors.success : colors.primaryDark} />
              </View>
              <View>
                <Text accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28, fontWeight: "800", letterSpacing: -0.5, color: colors.foreground, fontFamily: fonts.heading }}>
                  {isEnabled ? "Nura is locked to you" : "Keep Nura for your eyes only"}
                </Text>
                <Text style={{ marginTop: 6, fontSize: 14.5, lineHeight: 21, color: colors.mutedText, fontFamily: fonts.body }}>
                  Open the app with the same fingerprint, face or PIN that unlocks your phone.
                </Text>
              </View>
              <Button
                label={isEnabled ? "Turn off App Lock" : "Turn on App Lock"}
                variant={isEnabled ? "neutral" : "primary"}
                onPress={isEnabled ? handleDisable : handleEnable}
                loading={isVerifying}
                fullWidth
              />
            </View>

            <View>
              <SectionHeader title="How it works" />
              <ListGroup>
                <ListRow icon="phone-portrait-outline" iconColor={colors.primaryDark} iconBg={colors.primaryLight} title="Locks when you leave" description="It asks again each time you come back." trailing="none" />
                <ListRow icon="finger-print-outline" iconColor={colors.primaryDark} iconBg={colors.primaryLight} title="Nothing new to remember" description="Your phone checks it's you. Nura never sees your PIN or fingerprint." trailing="none" />
              </ListGroup>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}
