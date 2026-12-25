import React from "react";
import { Text, View } from "react-native";
import Pressable from "./PressableFeedback";
import { useTheme } from "./theme";
import { withAlpha } from "./ui-tokens";
import { APP_LANGUAGES } from "../lib/i18n";
import { setAppLanguage, useAppLanguage } from "../lib/language";
import { haptics } from "../lib/haptics";

/** EN / हि switch. Each language is always written in its own script. */
export function LanguageToggle({ onBerry, full }: { onBerry?: boolean; /** Whole names, for settings. */ full?: boolean }) {
  const { colors, fonts } = useTheme();
  const language = useAppLanguage();
  const thumb = onBerry ? "#FFFFFF" : colors.primary;

  return (
    <View
      accessibilityRole="radiogroup"
      style={{ flexDirection: "row", padding: 3, borderRadius: 999, backgroundColor: onBerry ? withAlpha("#FFFFFF", 0.12) : colors.surfaceSoft }}
    >
      {APP_LANGUAGES.map((item) => {
        const selected = item.code === language;
        return (
          <Pressable
            key={item.code}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={item.label}
            hitSlop={{ top: 8, bottom: 8 }}
            onPress={() => {
              if (selected) return;
              haptics.select();
              setAppLanguage(item.code);
            }}
            style={{
              minWidth: 42,
              height: 32,
              paddingHorizontal: full ? 14 : 8,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: selected ? thumb : "transparent",
            }}
          >
            <Text
              userText
              style={{
                fontSize: 13,
                lineHeight: 20,
                fontWeight: "700",
                fontFamily: fonts.body,
                color: onBerry ? (selected ? "#2B0A1C" : "#FFFFFF") : selected ? colors.buttonText : colors.foreground,
              }}
            >
              {full ? item.label : item.short}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
