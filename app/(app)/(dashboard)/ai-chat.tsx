import { Redirect } from "expo-router";
import React from "react";

export default function AiChatTab() {
  // The center avatar opens the Nura AI home (type or tap the mic), never
  // straight into voice mode: a sudden mic prompt in a health app feels
  // intrusive, and most people expect to type. The tab press is handled in
  // _layout.tsx; this only covers a direct link to the tab.
  return <Redirect href="/(app)/qa-history" />;
}
