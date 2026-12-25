import { useRouter } from "expo-router";
import React, { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { useAppConfig } from "./app-config";
import { FeatureCard, FeatureCardGrid } from "./FeatureCard";
import { fadeIn } from "./motion";
import { SectionHeader } from "./ScreenHeader";
import { SegmentedControl } from "./SegmentedControl";
import { useViewer } from "../hooks/useViewer";
import { hubTilesFor } from "../lib/appConfig";
import { shortTitles, type HubPlacementKey } from "../lib/hubLayout";

type GalleryHub = "care" | "wellness" | "explore";

const HUBS: Record<GalleryHub, { label: string; placement: HubPlacementKey; route: "/(app)/care-hub" | "/(app)/wellness-hub" | "/(app)/explore-hub" }> = {
  care: { label: "Care", placement: "care_hub", route: "/(app)/care-hub" },
  wellness: { label: "Wellness", placement: "wellness_hub", route: "/(app)/wellness-hub" },
  explore: { label: "Explore", placement: "explore_hub", route: "/(app)/explore-hub" },
};

/** Under the wide first card; "See all" opens the hub with everything. */
const SMALL = 4;

/**
 * Home's "More for you": the features themselves as picture cards (a
 * wide one, then two a row), one hub at a time. Tiles, order and launch states are the hub's own
 * (App CMS). `except` = the person's shortcuts, already on Home.
 */
export function FeatureGallery({ except, title }: { except: string[]; title: string }) {
  const router = useRouter();
  const { config } = useAppConfig();
  const viewer = useViewer();
  const [picked, setPicked] = useState<GalleryHub | null>(null);

  // Community has its own tab, and a pinned shortcut is already on Home.
  const left = { has: (key: string) => key === "community" || except.includes(key) };
  const shown = (Object.keys(HUBS) as GalleryHub[])
    .map((hub) => ({ hub, tiles: shortTitles(hubTilesFor(config, HUBS[hub].placement, viewer)).filter((t) => !left.has(t.key)) }))
    .filter((h) => h.tiles.length > 0);
  if (shown.length === 0) return null;
  const current = shown.find((h) => h.hub === picked) ?? shown[0];

  return (
    <View className="mb-7">
      <SectionHeader
        title={title}
        actionLabel="See all"
        onAction={() => router.push(HUBS[current.hub].route)}
        style={{ marginHorizontal: 24 }}
      />
      {shown.length > 1 ? (
        <SegmentedControl
          segments={shown.map(({ hub }) => ({ key: hub, label: config.screenTitles[HUBS[hub].placement] ?? HUBS[hub].label }))}
          value={current.hub}
          onChange={setPicked}
          style={{ marginHorizontal: 24, marginBottom: 16 }}
        />
      ) : null}
      <Animated.View key={current.hub} entering={fadeIn}>
        <View style={{ marginHorizontal: 24, gap: 12 }}>
          <FeatureCard tile={current.tiles[0]} wide />
          <FeatureCardGrid tiles={current.tiles.slice(1, 1 + SMALL)} />
        </View>
      </Animated.View>
    </View>
  );
}
