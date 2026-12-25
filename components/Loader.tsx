import React from "react";
import { Text, View, ViewStyle } from "react-native";
import { NuraLoaderArt } from "./NuraLoaderArt";
import { useTheme } from "./theme";

/**
 * Branded, theme-aware app loader: the Nura logo drawing itself in and out.
 * Use this instead of a bare <ActivityIndicator> anywhere the app is waiting —
 * it's the default spinner inside LoadingErrorState, and can be dropped in
 * directly as a full-screen or inline loader.
 */
export function Loader({
  size = 72,
  label,
  fullscreen = false,
  style,
}: {
  size?: number;
  label?: string;
  fullscreen?: boolean;
  style?: ViewStyle;
}) {
  const { colors, fonts } = useTheme();

  const content = (
    <View className="items-center" style={style}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={label ?? "Loading"}>
        <NuraLoaderArt size={size} />
      </View>
      {label ? (
        <Text
          className="mt-4 text-sm font-semibold"
          style={{ color: colors.mutedText, fontFamily: fonts.body }}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );

  if (fullscreen) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: colors.background }}>
        {content}
      </View>
    );
  }
  return content;
}
