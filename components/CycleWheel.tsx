import React from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "./theme";

/**
 * One cycle as a ring of day dots, the same picture as the welcome screen:
 * period days first, then the rest, with today in coral. Children sit in the
 * middle. `onBerry` is for the berry card in either theme.
 */
export function CycleWheel({
  days,
  periodDays,
  today,
  size = 240,
  onBerry,
  children,
}: {
  days: number;
  periodDays: number;
  /** 1-based cycle day. */
  today?: number;
  size?: number;
  onBerry?: boolean;
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const gap = (Math.PI * size) / days;
  const big = Math.min(8, gap * 0.36);
  const radius = size / 2 - big * 1.5;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        {Array.from({ length: days }, (_, i) => {
          const angle = (i / days) * 2 * Math.PI - Math.PI / 2;
          const isToday = today === i + 1;
          const isPeriod = i < periodDays;
          return (
            <Circle
              key={i}
              cx={size / 2 + radius * Math.cos(angle)}
              cy={size / 2 + radius * Math.sin(angle)}
              r={isToday ? big * 1.4 : isPeriod ? big : big * 0.55}
              fill={isToday ? "#FF8A73" : isPeriod ? (onBerry ? "#F2A0B4" : colors.primary) : onBerry ? "rgba(255,255,255,0.28)" : colors.border}
            />
          );
        })}
      </Svg>
      {children}
    </View>
  );
}
