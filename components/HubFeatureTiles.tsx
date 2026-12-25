import { GradientCard } from "./GradientCard";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { genZLabel, useGenZMode } from "./genz-mode";
import { ListGroup, ListRow } from "./ListGroup";
import { NuraAvatar } from "./NuraAvatar";
import { useTheme } from "./theme";
import { LOCKED_OPACITY, PauseDot, TilePill, isLocked, launchSuffix, useTilePress } from "./LaunchTileParts";
import { getHeroGradient, getShadow } from "./ui-tokens";
import { HubTile } from "../lib/appConfig";
import { trackUse } from "../lib/usage";
import { Icon } from "./Icon";
import { PressableScale } from "./PressableScale";
import { SendButton } from "./SendButton";

/**
 * What the hub screens draw besides picture cards (components/FeatureCard.tsx):
 * `HubTileList` (rows in one white card) and the two hero cards (`HubHero`).
 * Coming soon or paused tiles are drawn locked and open their sheet on tap
 * (components/LaunchTileParts.tsx).
 */

/** A website or another app, so the tile says it leaves the app. */
const isExternal = (tile: HubTile) => tile.action.type === "url" || tile.action.type === "app";

function useTileTitle(tile: HubTile) {
  const { enabled: genZ } = useGenZMode();
  return tile.builtIn ? genZLabel(tile.title, genZ) : tile.title;
}

/** Rows in one white card. Every icon is the brand rose: a column of different colours reads as noise. */
export function HubTileList({ tiles }: { tiles: HubTile[] }) {
  return (
    <ListGroup style={{ marginHorizontal: 24 }}>
      {tiles.map((tile) => (
        <HubRow key={tile.key} feature={tile} />
      ))}
    </ListGroup>
  );
}

function HubRow({ feature }: { feature: HubTile }) {
  const { colors } = useTheme();
  const onPress = useTilePress(feature);
  const title = useTileTitle(feature);
  const soon = feature.launch.access === "soon";
  return (
    <ListRow
      icon={feature.icon as any}
      iconColor={colors.primary}
      iconBg={colors.primaryLight}
      title={title}
      description={feature.description}
      onPress={onPress}
      accessibilityLabel={[title, launchSuffix(feature)].filter(Boolean).join(", ")}
      // A Coming soon row doesn't lead anywhere yet, so no chevron.
      trailing={soon ? "none" : isExternal(feature) && !isLocked(feature) ? "external" : "chevron"}
      dim={soon ? LOCKED_OPACITY : 1}
      titleAccessory={<TilePill tile={feature} />}
      iconAccessory={feature.launch.access === "paused" ? <PauseDot /> : null}
    />
  );
}

/* ─────────────────────────────── Hero cards ─────────────────────────────── */

/** The hub's lead feature drawn big (lib/hubLayout.ts HUB_HERO). Only ever given an open tile. */
export function HubHero({ tile }: { tile: HubTile }) {
  return tile.key === "nuraAi" ? <AskHero tile={tile} /> : <BookHero tile={tile} />;
}

/** Berry card with one call to action (Care & Insights → consultation). */
function BookHero({ tile }: { tile: HubTile }) {
  const { colors, isDark, fonts } = useTheme();
  const onPress = useTilePress(tile);
  const title = useTileTitle(tile);
  // Same berry card as Home's cycle card.
  const gradient = getHeroGradient(colors, isDark) as [string, string, ...string[]];
  const berry = "#2B0A1C";
  return (
    <GradientCard colors={gradient} containerStyle={{ marginHorizontal: 24 }} style={{ padding: 20, gap: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 52, height: 52, borderRadius: 17, borderCurve: "continuous", backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" }}>
            <Icon set="mci" name="doctor" size={26} color={colors.coral} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text numberOfLines={2} maxFontSizeMultiplier={1.4} style={{ fontSize: 20, lineHeight: 26, fontWeight: "700", letterSpacing: -0.5, color: "#FFFFFF", fontFamily: fonts.heading }}>
              {title}
            </Text>
            <Text numberOfLines={2} maxFontSizeMultiplier={1.4} style={{ fontSize: 13, lineHeight: 18, color: "#FFFFFF", opacity: 0.85, fontFamily: fonts.body }}>
              {tile.description}
            </Text>
          </View>
        </View>
        <PressableScale
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${title}, book a call`}
          style={{ height: 50, borderRadius: 25, backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
        >
          <Icon set="ion" name="calendar-outline" size={18} color={berry} />
          <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 15, fontWeight: "700", color: berry, fontFamily: fonts.body }}>
            Book a call
          </Text>
          <Icon set="ion" name="arrow-forward" size={16} color={berry} />
        </PressableScale>
    </GradientCard>
  );
}

/** White card with Nura's avatar and a question box (Wellness & Support → Nura AI). Sending opens a new chat with the question. */
function AskHero({ tile }: { tile: HubTile }) {
  const { colors, isDark, fonts } = useTheme();
  const router = useRouter();
  const onPress = useTilePress(tile);
  const title = useTileTitle(tile);
  const [question, setQuestion] = useState("");

  function send() {
    const q = question.trim();
    if (!q) return onPress();
    trackUse(tile.key, "tap");
    setQuestion("");
    router.push({ pathname: "/(app)/qa", params: { new: "1", q } });
  }

  return (
    <View className="mx-6" style={{ backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous", padding: 20, gap: 16, ...getShadow(colors, isDark) }}>
        <PressableScale
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${title}. Open chats`}
          style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
        >
          <NuraAvatar size={56} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={{ fontSize: 17, lineHeight: 24, fontWeight: "700", color: colors.foreground, fontFamily: fonts.heading }}>
              {title}
            </Text>
            <Text numberOfLines={2} maxFontSizeMultiplier={1.4} style={{ fontSize: 13, lineHeight: 18, color: colors.mutedText, fontFamily: fonts.body }}>
              {tile.description}
            </Text>
          </View>
          <Icon set="ion" name="chevron-forward" size={18} color={colors.mutedText} />
        </PressableScale>
        <View
          style={{
            height: 48,
            borderRadius: 24,
            backgroundColor: colors.background,
            borderWidth: 1,
            borderColor: colors.border,
            flexDirection: "row",
            alignItems: "center",
            paddingLeft: 18,
            paddingRight: 5,
            gap: 8,
          }}
        >
          <TextInput
            value={question}
            onChangeText={setQuestion}
            onSubmitEditing={send}
            returnKeyType="send"
            placeholder="Ask about your body or cycle…"
            placeholderTextColor={colors.mutedText}
            accessibilityLabel={`Ask ${title}`}
            maxFontSizeMultiplier={1.3}
            style={{ flex: 1, minWidth: 0, fontSize: 14, color: colors.foreground, fontFamily: fonts.body, paddingVertical: 0 }}
          />
          <SendButton onPress={send} size={36} />
        </View>
    </View>
  );
}
