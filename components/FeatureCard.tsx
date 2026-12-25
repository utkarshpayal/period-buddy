import React from "react";
import { Text, View } from "react-native";
import { ART_HEIGHT, ART_WIDTH, FeatureArt } from "./FeatureArt";
import { genZLabel, useGenZMode } from "./genz-mode";
import { Icon } from "./Icon";
import { LOCKED_OPACITY, PauseDot, TilePill, isLocked, launchSuffix, useTilePress } from "./LaunchTileParts";
import { PressableScale } from "./PressableScale";
import { useTheme, type ThemeColors } from "./theme";
import { withAlpha } from "./ui-tokens";
import type { HubTile } from "../lib/appConfig";

/** How much bigger the wide card's picture is. */
const WIDE_SCALE = 1.4;

/**
 * A feature as a tinted picture card: its name top left, its drawing
 * (components/FeatureArt.tsx) standing on the bottom right edge. `wide` takes
 * the full row and adds the one-line description.
 */
export function FeatureCard({
  tile,
  wide = false,
  onPress,
  accessibilityLabel,
  accessory,
  selected,
  disabled = false,
}: {
  tile: HubTile;
  wide?: boolean;
  /** Instead of opening the feature (Customize Home). */
  onPress?: () => void;
  accessibilityLabel?: string;
  /** A small mark in the top right corner. */
  accessory?: React.ReactNode;
  /** Draws a ring and reads as a checkbox. */
  selected?: boolean;
  disabled?: boolean;
}) {
  const { colors, fonts, isDark } = useTheme();
  const { enabled: genZ } = useGenZMode();
  const openTile = useTilePress(tile);
  const title = tile.builtIn ? genZLabel(tile.title, genZ) : tile.title;
  // Mint is a wash colour; its drawings use the darker text-safe mint.
  const ink = tile.colorKey === "accent" ? colors.accentText : colors[tile.colorKey];
  const dim = tile.launch.access === "soon" ? LOCKED_OPACITY : 1;
  const external = (tile.action.type === "url" || tile.action.type === "app") && !isLocked(tile);
  const scale = wide ? WIDE_SCALE : 1;
  const halo = 132 * scale;

  return (
    <PressableScale
      onPress={onPress ?? openTile}
      disabled={disabled}
      accessibilityRole={selected === undefined ? "button" : "checkbox"}
      accessibilityState={selected === undefined ? undefined : { checked: selected, disabled }}
      accessibilityLabel={accessibilityLabel ?? [title, launchSuffix(tile), tile.description, external ? "Opens outside the app" : null].filter(Boolean).join(", ")}
      style={{
        flex: wide ? undefined : 1,
        minHeight: 136,
        borderRadius: 24,
        borderCurve: "continuous",
        overflow: "hidden",
        opacity: disabled ? 0.45 : 1,
        backgroundColor: colors[`${tile.colorKey}Light` as keyof ThemeColors],
      }}
    >
      {/* One soft disc behind the drawing, so it stands on something. */}
      <View
        pointerEvents="none"
        style={{ position: "absolute", right: -halo * 0.16, bottom: -halo * 0.36, width: halo, height: halo, borderRadius: halo / 2, backgroundColor: withAlpha(ink, isDark ? 0.12 : 0.08) }}
      />
      <View style={{ flex: 1, padding: wide ? 18 : 14, paddingBottom: wide ? 18 : ART_HEIGHT, paddingRight: wide ? ART_WIDTH * scale + 20 : accessory ? 40 : 14, justifyContent: wide ? "center" : "flex-start", gap: 4 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center" }}>
          <Text
            numberOfLines={2}
            maxFontSizeMultiplier={1.3}
            style={{ flexShrink: 1, fontSize: wide ? 19 : 15, lineHeight: wide ? 25 : 20, fontWeight: "700", letterSpacing: wide ? -0.5 : -0.2, color: colors.foreground, fontFamily: fonts.heading, opacity: dim }}
          >
            {title}
          </Text>
          <TilePill tile={tile} />
          {external ? <Icon set="ion" name="open-outline" size={15} color={colors.mutedText} style={{ marginLeft: 6 }} /> : null}
        </View>
        {wide && tile.description ? (
          <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={{ fontSize: 13.5, lineHeight: 19, color: colors.foreground, opacity: 0.72 * dim, fontFamily: fonts.body }}>
            {tile.description}
          </Text>
        ) : null}
      </View>
      <View pointerEvents="none" style={{ position: "absolute", right: wide ? 14 : 8, bottom: 0, opacity: dim }}>
        <FeatureArt
          feature={tile.key}
          icon={tile.icon}
          scale={scale}
          ink={ink}
          mid={withAlpha(ink, isDark ? 0.5 : 0.38)}
          soft={withAlpha(ink, isDark ? 0.28 : 0.18)}
          paper={isDark ? colors.background : "#FFFFFF"}
        />
        {tile.launch.access === "paused" ? <PauseDot /> : null}
      </View>
      {selected ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 24, borderCurve: "continuous", borderWidth: 2, borderColor: colors.primary }} /> : null}
      {accessory ? <View pointerEvents="none" style={{ position: "absolute", top: 11, right: 11 }}>{accessory}</View> : null}
    </PressableScale>
  );
}

/** Two cards a row; an odd last one takes the whole row. */
export function FeatureCardGrid({ tiles }: { tiles: HubTile[] }) {
  const rows: HubTile[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View style={{ gap: 12 }}>
      {rows.map((row) =>
        row.length === 1 ? (
          <FeatureCard key={row[0].key} tile={row[0]} wide />
        ) : (
          <View key={row[0].key} style={{ flexDirection: "row", gap: 12 }}>
            {row.map((tile) => (
              <FeatureCard key={tile.key} tile={tile} />
            ))}
          </View>
        ),
      )}
    </View>
  );
}
