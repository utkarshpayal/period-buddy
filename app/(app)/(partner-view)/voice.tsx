import { Redirect } from "expo-router";
import React from "react";

// Not a tab any more: only an old link lands here. It has no tap behind it to
// ask for the mic, so it goes to the overview, where Nura is in the corner.
export default function PartnerViewVoiceTab() {
  return <Redirect href="/(app)/(partner-view)/overview" />;
}
