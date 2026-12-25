import React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { FeatureCardGrid } from "./FeatureCard";
import { shortTitles } from "../lib/hubLayout";
import type { HubTile } from "../lib/appConfig";

/** Home's Shortcuts (Profile → Customize Home): the same picture cards as More for you and the hubs. */
export function HomeShortcuts({ tiles, style }: { tiles: HubTile[]; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginHorizontal: 24 }, style]}>
      <FeatureCardGrid tiles={shortTitles(tiles)} />
    </View>
  );
}
