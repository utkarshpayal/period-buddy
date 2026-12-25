import { Redirect } from "expo-router";
import React from "react";

export default function AiChatTab() {
  // Not a tab any more: only an old link (a push's route, say) lands here.
  return <Redirect href="/(app)/qa-history" />;
}
