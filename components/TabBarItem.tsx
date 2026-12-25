import React, { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useTheme } from "./theme";
import { Icon } from "./Icon";

/**
 * Shared bottom-tab item for both the dashboard and partner-view tab bars
 * (which must look identical). The active tab is the brand colour with a heavier
 * icon that lifts a touch; no highlight behind it.
 */
export function TabBarItem({
  focused,
  iconFocused,
  iconUnfocused,
  label,
  showBadge = false,
}: {
  focused: boolean;
  iconFocused: string;
  iconUnfocused: string;
  label: string;
  showBadge?: boolean;
}) {
  const { colors, fonts } = useTheme();
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(focused ? 1 : 0, {
      damping: 16,
      stiffness: 180,
      mass: 0.6,
    });
  }, [focused, progress]);

  const iconWrapStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -progress.value * 1.5 }],
  }));

  return (
    <View style={{ alignItems: "center", justifyContent: "center", width: 72 }}>
      <Animated.View style={iconWrapStyle}>
        <View
          style={{
            borderRadius: 16, borderCurve: "continuous",
            paddingHorizontal: 18,
            paddingVertical: 6,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View pointerEvents="none">
            <Icon
              set="ion"
              name={focused ? iconFocused : iconUnfocused}
              size={21}
              strokeWidth={focused ? 2.4 : 2}
              color={focused ? colors.primary : colors.mutedText}
            />
          </View>
          {showBadge && (
            <View
              style={{
                position: "absolute",
                zIndex: 2,
                elevation: 2,
                top: 3,
                right: 12,
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: colors.danger,
              }}
            />
          )}
        </View>
      </Animated.View>

      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.1}
        style={{
          marginTop: 2,
          fontFamily: fonts.body,
          fontSize: 11,
          fontWeight: focused ? "700" : "600",
          color: focused ? colors.primary : colors.mutedText,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
