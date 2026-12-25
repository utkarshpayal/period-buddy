import React from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomSheet } from "../BottomSheet";
import { Button } from "../Button";
import { FeatureCard } from "../FeatureCard";
import { Icon } from "../Icon";
import { useTheme } from "../theme";
import { haptics } from "../../lib/haptics";
import { MAX_SHORTCUTS } from "../../lib/homeLayout";
import { shortTitles } from "../../lib/hubLayout";
import type { HubTile } from "../../lib/appConfig";

/** Every feature as its picture card, by area: tap to pin or unpin, up to four. */
export function ShortcutPicker({ groups, picked, onToggle, onClose, visible }: {
  groups: { key: string; title: string; tiles: HubTile[] }[];
  picked: string[];
  onToggle: (key: string) => void;
  onClose: () => void;
  visible: boolean;
}) {
  const { colors, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const full = picked.length >= MAX_SHORTCUTS;

  const rows = (tiles: HubTile[]) => {
    const out: HubTile[][] = [];
    for (let i = 0; i < tiles.length; i += 2) out.push(tiles.slice(i, i + 2));
    return out;
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} style={{ maxHeight: "88%" }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 4, paddingBottom: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, fontSize: 20, lineHeight: 28, fontWeight: "700", letterSpacing: -0.5, color: colors.foreground, fontFamily: fonts.heading }}>
          Pick your shortcuts
        </Text>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"], color: full ? colors.primaryDark : colors.mutedText, fontFamily: fonts.body }}>
          {`${picked.length} of ${MAX_SHORTCUTS}`}
        </Text>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 16, gap: 22 }}>
        {groups.map((group) => (
          <View key={group.key} style={{ gap: 12 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: colors.mutedText, fontFamily: fonts.body }}>{group.title}</Text>
            {rows(shortTitles(group.tiles)).map((row) => (
              <View key={row[0].key} style={{ flexDirection: "row", gap: 12 }}>
                {row.map((tile) => {
                  const on = picked.includes(tile.key);
                  return (
                    <FeatureCard
                      key={tile.key}
                      tile={tile}
                      selected={on}
                      disabled={!on && full}
                      onPress={() => {
                        haptics.select();
                        onToggle(tile.key);
                      }}
                      accessory={
                        on ? (
                          <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
                            <Icon set="ion" name="checkmark" size={15} color={colors.buttonText} />
                          </View>
                        ) : null
                      }
                    />
                  );
                })}
                {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 16) }}>
        <Button label="Done" onPress={onClose} fullWidth />
      </View>
    </BottomSheet>
  );
}
