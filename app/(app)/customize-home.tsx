import React, { useState } from "react";
import { ScrollView, StatusBar, StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppConfig } from "../../components/app-config";
import { Chip } from "../../components/Chip";
import { MiniHome } from "../../components/customize-home/MiniHome";
import { ShortcutPicker } from "../../components/customize-home/ShortcutPicker";
import { FeatureCard } from "../../components/FeatureCard";
import { genZLabel, useGenZMode } from "../../components/genz-mode";
import { useHomeLayout } from "../../components/home-layout";
import { Icon } from "../../components/Icon";
import { motion } from "../../components/motion";
import { PressableScale } from "../../components/PressableScale";
import { ScreenHeader, SectionHeader } from "../../components/ScreenHeader";
import { useTheme } from "../../components/theme";
import { getShadow } from "../../components/ui-tokens";
import { useViewer } from "../../hooks/useViewer";
import { alert } from "../../lib/alert";
import { FEATURE_REGISTRY, shownSections, type HubTile } from "../../lib/appConfig";
import { haptics } from "../../lib/haptics";
import {
  DEFAULT_HOME_LAYOUT,
  HOME_PRESETS,
  MAX_SHORTCUTS,
  OPTIONAL_SECTIONS,
  QUICK_LOG_MAX,
  QUICK_LOG_OPTIONS,
  activePreset,
  applyPreset,
  isDefaultLayout,
  isOptional,
  moveSection,
  orderedSections,
  pickableTiles,
  shortcutTiles,
  toggleQuickLog,
  toggleSection,
  toggleShortcut,
  visibleSections,
  type HomeLayout,
} from "../../lib/homeLayout";
import { shortTitles } from "../../lib/hubLayout";
import { useContentWidth } from "../../lib/layout";

const PREVIEW_WIDTH = 116;
const PREVIEW_HEIGHT = 196;

/**
 * Profile → Customize Home. Four choices, no more (lib/homeLayout.ts says
 * why): a ready-made layout, up to four shortcuts, the quick-log buttons,
 * and which sections show in what order. Saved to the account as they go
 * (components/home-layout.tsx); only what the App CMS shows them is offered.
 */
export default function CustomizeHome() {
  const { colors, fonts, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { enabled: genZ } = useGenZMode();
  const { config } = useAppConfig();
  const viewer = useViewer();
  const { layout, setLayout } = useHomeLayout();
  const compact = useContentWidth() < 360;
  const [picking, setPicking] = useState(false);

  const cmsKeys = shownSections(config, "home", viewer)
    .map((s) => s.key)
    .filter(isOptional);
  const shown = visibleSections(cmsKeys, layout);
  const sections = [...shown, ...orderedSections(cmsKeys, layout).filter((k) => layout.hidden.includes(k))];
  const standard = isDefaultLayout(layout);
  const preset = activePreset(layout);
  const own = !standard && !preset;

  const pinned = shortcutTiles(config, viewer, layout);
  const pinnedKeys = pinned.map((t) => t.key);
  const groups = pickableTiles(config, viewer).map((g) => ({
    key: g.placement,
    title: config.screenTitles[g.placement as keyof typeof config.screenTitles] ?? genZLabel(g.label, genZ),
    tiles: g.tiles,
  }));

  // Only a Home they made themselves is worth asking about.
  const use = (next: HomeLayout, name: string) => {
    const apply = () => {
      haptics.select();
      setLayout(next);
    };
    if (!own) return apply();
    alert(`Use “${name}”?`, "It replaces the Home you made.", [
      { text: "Cancel", style: "cancel" },
      { text: "Use it", onPress: apply },
    ]);
  };

  const colorsOf = (keys: string[]) => keys.flatMap((k) => FEATURE_REGISTRY.find((f) => f.key === k)?.colorKey ?? []);
  const layouts = [
    ...(own ? [{ key: "own", label: "Yours", forWho: "The Home you made", layout, on: true }] : []),
    { key: "standard", label: "Standard", forWho: "A bit of everything", layout: DEFAULT_HOME_LAYOUT, on: standard },
    ...HOME_PRESETS.map((p) => ({ key: p.key, label: p.label, forWho: p.forWho, layout: applyPreset(p), on: preset === p.key })),
  ];

  const heading = (title: string, count?: string) => (
    <View style={{ marginTop: 28, marginHorizontal: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <SectionHeader title={title} style={{ flexShrink: 1 }} />
      {count ? <Text style={{ marginBottom: 12, fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"], color: colors.mutedText, fontFamily: fonts.body }}>{count}</Text> : null}
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />
      <ScreenHeader title="Customize Home" />
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        {/* LAYOUTS: each card is a small picture of the Home it gives. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 4, gap: 12 }}
          accessibilityRole="radiogroup"
        >
          {layouts.map((l) => (
            <PressableScale
              key={l.key}
              onPress={() => (l.on ? undefined : use(l.layout, l.label))}
              accessibilityRole="radio"
              accessibilityState={{ selected: l.on }}
              accessibilityLabel={`${l.label}. ${l.forWho}`}
              style={{ width: PREVIEW_WIDTH + 20, borderRadius: 24, borderCurve: "continuous", padding: 10, backgroundColor: colors.surface, ...getShadow(colors, isDark) }}
            >
              <MiniHome
                sections={visibleSections(cmsKeys, l.layout)}
                quickLog={l.layout.quickLog.length}
                shortcuts={l.key === "own" ? pinned.map((t) => t.colorKey) : colorsOf(l.layout.shortcuts ?? [])}
                width={PREVIEW_WIDTH}
                height={PREVIEW_HEIGHT}
              />
              <View style={{ marginTop: 10, minHeight: 60 }}>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 14.5, lineHeight: 21, fontWeight: "700", color: colors.foreground, fontFamily: fonts.heading }}>
                  {l.label}
                </Text>
                <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={{ fontSize: 13, lineHeight: 18, color: colors.mutedText, fontFamily: fonts.body }}>
                  {l.forWho}
                </Text>
              </View>
              {l.on ? (
                <>
                  <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 24, borderCurve: "continuous", borderWidth: 2, borderColor: colors.primary }} />
                  <View style={{ position: "absolute", top: PREVIEW_HEIGHT - 20, right: 16, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
                    <Icon set="ion" name="checkmark" size={15} color={colors.buttonText} />
                  </View>
                </>
              ) : null}
            </PressableScale>
          ))}
        </ScrollView>

        {cmsKeys.includes("shortcuts") ? (
          <>
            {heading(genZLabel("Shortcuts", genZ), `${pinnedKeys.length} of ${MAX_SHORTCUTS}`)}
            <PinnedGrid tiles={shortTitles(pinned)} onRemove={(key) => setLayout(toggleShortcut(layout, pinnedKeys, key))} onAdd={() => setPicking(true)} />
          </>
        ) : null}

        {heading("Quick log", `${layout.quickLog.length} of ${QUICK_LOG_MAX}`)}
        <View style={{ marginHorizontal: 24, flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {QUICK_LOG_OPTIONS.map((o) => {
            const on = layout.quickLog.includes(o.key);
            const next = toggleQuickLog(layout, o.key);
            return (
              <View key={o.key} style={{ opacity: !on && next === layout ? 0.45 : 1 }}>
                <Chip label={o.label} icon={o.icon} selected={on} accessibilityRole="checkbox" onPress={() => (next === layout ? undefined : setLayout(next))} />
              </View>
            );
          })}
        </View>

        {heading("Sections")}
        <View style={{ marginHorizontal: 24, borderRadius: 24, borderCurve: "continuous", backgroundColor: colors.surface, ...getShadow(colors, isDark) }}>
          {sections.map((key, i) => {
            const section = OPTIONAL_SECTIONS.find((s) => s.key === key)!;
            const on = shown.includes(key);
            const label = genZLabel(section.label, genZ);
            return (
              <Animated.View key={key} layout={LinearTransition.duration(motion.duration.base)}>
                {i > 0 ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: compact ? 16 : 68 }} /> : null}
                <View style={{ minHeight: 64, flexDirection: "row", alignItems: "center", paddingLeft: compact ? 16 : 14, paddingRight: 14, gap: compact ? 8 : 12 }}>
                  {/* On narrow phones the name needs the room more than the icon does. */}
                  {compact ? null : (
                    <View style={{ width: 42, height: 42, borderRadius: 14, borderCurve: "continuous", backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center", opacity: on ? 1 : 0.5 }}>
                      <Icon set="ion" name={section.icon as any} size={20} color={colors.primaryDark} />
                    </View>
                  )}
                  <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: 20, fontWeight: "700", color: on ? colors.foreground : colors.mutedText, fontFamily: fonts.body }}>
                    {label}
                  </Text>
                  {on ? (
                    <View style={{ flexDirection: "row" }}>
                      {([[-1, "chevron-up", "Move {0} up"], [1, "chevron-down", "Move {0} down"]] as const).map(([dir, icon, a11y]) => {
                        const at = shown.indexOf(key) + dir;
                        const stuck = at < 0 || at >= shown.length;
                        return (
                          <TouchableOpacity
                            key={dir}
                            disabled={stuck}
                            onPress={() => {
                              haptics.select();
                              setLayout(moveSection(cmsKeys, layout, key, dir));
                            }}
                            hitSlop={{ top: 8, bottom: 8 }}
                            accessibilityRole="button"
                            accessibilityLabel={a11y.replace("{0}", label)}
                            accessibilityState={{ disabled: stuck }}
                            style={{ width: 34, height: 34, alignItems: "center", justifyContent: "center", opacity: stuck ? 0.25 : 1 }}
                          >
                            <Icon set="ion" name={icon} size={19} color={colors.mutedText} />
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}
                  <Switch
                    value={on}
                    onValueChange={(next) => setLayout(toggleSection(cmsKeys, layout, key, next))}
                    trackColor={{ true: colors.primary, false: colors.border }}
                    thumbColor="#FFFFFF"
                    // react-native-web colours the "on" knob separately (teal by default).
                    {...({ activeThumbColor: "#FFFFFF" } as object)}
                    accessibilityLabel={label}
                  />
                </View>
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>

      <ShortcutPicker
        visible={picking}
        groups={groups}
        picked={pinnedKeys}
        onToggle={(key) => setLayout(toggleShortcut(layout, pinnedKeys, key))}
        onClose={() => setPicking(false)}
      />
    </SafeAreaView>
  );
}

/** The pinned cards with ×, then one Add card while there's room. */
function PinnedGrid({ tiles, onAdd, onRemove }: { tiles: HubTile[]; onAdd: () => void; onRemove: (key: string) => void }) {
  const { colors, fonts } = useTheme();
  const slots: (HubTile | null)[] = tiles.length < MAX_SHORTCUTS ? [...tiles, null] : tiles;
  const rows: (HubTile | null)[][] = [];
  for (let i = 0; i < slots.length; i += 2) rows.push(slots.slice(i, i + 2));
  return (
    <View style={{ marginHorizontal: 24, gap: 12 }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", gap: 12 }}>
          {row.map((tile) =>
            tile ? (
              <FeatureCard
                key={tile.key}
                tile={tile}
                onPress={() => onRemove(tile.key)}
                accessibilityLabel={`Remove ${tile.title}`}
                accessory={
                  <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.foreground }}>
                    <Icon set="ion" name="close" size={14} color={colors.background} />
                  </View>
                }
              />
            ) : (
              <PressableScale
                key="add"
                onPress={onAdd}
                accessibilityRole="button"
                accessibilityLabel="Add a shortcut"
                style={{ flex: 1, minHeight: tiles.length ? 136 : 96, borderRadius: 24, borderCurve: "continuous", borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.primary, alignItems: "center", justifyContent: "center", gap: 6 }}
              >
                <Icon set="ion" name="add" size={26} color={colors.primary} />
                <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 14.5, fontWeight: "700", color: colors.primaryDark, fontFamily: fonts.body }}>
                  Add a shortcut
                </Text>
              </PressableScale>
            ),
          )}
          {row.length === 1 && row[0] ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}
