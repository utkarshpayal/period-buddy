import { Stack } from "expo-router";
import React from "react";
import { AppStateProvider } from "../../components/AppState";
import { HomeLayoutProvider } from "../../components/home-layout";
import { stackScreenOptions } from "../../components/motion";
import { useTheme } from "../../components/theme";
import { VoiceAssistantProvider } from "../../components/voice/VoiceAssistant";
import { VoiceLauncher } from "../../components/voice/VoiceLauncher";

export default function AppLayout() {
  const { colors } = useTheme();
  return (
    <AppStateProvider>
      <HomeLayoutProvider>
        <VoiceAssistantProvider>
          <Stack screenOptions={stackScreenOptions(colors.background)} />
          <VoiceLauncher />
        </VoiceAssistantProvider>
      </HomeLayoutProvider>
    </AppStateProvider>
  );
}
