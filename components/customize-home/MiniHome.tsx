import React from "react";
import { View } from "react-native";
import { useTheme, type ThemeColors } from "../theme";
import { getHeroGradient, withAlpha } from "../ui-tokens";
import type { HomeSectionKey, TileColorKey } from "../../lib/appConfig";

const PAD = 8;

/** A tiny drawing of a Home: the fixed top, then the given sections, cut off at the bottom like a real screen. */
export function MiniHome({ sections, quickLog, shortcuts, width, height }: {
  sections: HomeSectionKey[];
  quickLog: number;
  /** The shortcuts' colours, in order. */
  shortcuts: TileColorKey[];
  width: number;
  height: number;
}) {
  const { colors, isDark } = useTheme();
  const paper = isDark ? colors.surfaceStrong : "#FFFFFF";
  const line = withAlpha(colors.mutedText, 0.28);
  const tintOf = (key: TileColorKey) => colors[`${key}Light` as keyof ThemeColors];
  const inkOf = (key: TileColorKey) => withAlpha(key === "accent" ? colors.accentText : colors[key], 0.55);

  /** Tinted cards two a row; an odd last one is wide. */
  const cards = (keys: TileColorKey[], wideFirst = false) => {
    const rows: TileColorKey[][] = wideFirst ? [keys.slice(0, 1)] : [];
    for (let i = wideFirst ? 1 : 0; i < keys.length; i += 2) rows.push(keys.slice(i, i + 2));
    return (
      <View style={{ gap: 4 }}>
        {rows.map((row, r) => (
          <View key={r} style={{ flexDirection: "row", gap: 4 }}>
            {row.map((key, i) => (
              <View key={i} style={{ flex: 1, height: 21, borderRadius: 6, backgroundColor: tintOf(key), alignItems: "flex-end", justifyContent: "flex-end", padding: 4 }}>
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: inkOf(key) }} />
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  };

  const draw: Partial<Record<HomeSectionKey, React.ReactNode>> = {
    shortcuts: shortcuts.length ? cards(shortcuts) : null,
    moreForYou: cards(["primary", "lavender", "gold"], true),
    careCta: (
      <View style={{ height: 20, borderRadius: 6, backgroundColor: paper, flexDirection: "row", alignItems: "center", paddingHorizontal: 5, gap: 5 }}>
        <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colors.primaryLight }} />
        <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: line }} />
        <View style={{ width: 14, height: 8, borderRadius: 4, backgroundColor: colors.primaryLight }} />
      </View>
    ),
    insights: (
      <View style={{ height: 30, borderRadius: 6, backgroundColor: paper, flexDirection: "row", alignItems: "flex-end", padding: 6, gap: 5 }}>
        {[10, 15, 12, 18, 13].map((h, i) => (
          <View key={i} style={{ flex: 1, height: h, borderRadius: 2, backgroundColor: i === 3 ? colors.primary : colors.primaryLight }} />
        ))}
      </View>
    ),
    statPills: (
      <View style={{ flexDirection: "row", gap: 4 }}>
        {[colors.primary, colors.info].map((c) => (
          <View key={c} style={{ flex: 1, height: 18, borderRadius: 6, backgroundColor: paper, flexDirection: "row", alignItems: "center", paddingHorizontal: 5, gap: 4 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c }} />
            <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: line }} />
          </View>
        ))}
      </View>
    ),
  };

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width, height, borderRadius: 14, borderCurve: "continuous", overflow: "hidden", backgroundColor: colors.background, padding: PAD, gap: 7 }}
    >
      <View style={{ width: 30, height: 4, borderRadius: 2, backgroundColor: withAlpha(colors.foreground, 0.55) }} />
      <View style={{ height: 34, borderRadius: 8, backgroundColor: getHeroGradient(colors, isDark)[0], flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 7 }}>
        <View style={{ gap: 4 }}>
          <View style={{ width: 28, height: 4, borderRadius: 2, backgroundColor: "#FFFFFF" }} />
          <View style={{ width: 18, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.45)" }} />
        </View>
        <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2.5, borderColor: colors.coral }} />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i === 3 ? colors.primary : line }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
        {Array.from({ length: quickLog }, (_, i) => (
          <View key={i} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: i === 0 ? colors.primary : paper }} />
        ))}
      </View>
      {sections.map((key) => (draw[key] ? <React.Fragment key={key}>{draw[key]}</React.Fragment> : null))}
    </View>
  );
}
