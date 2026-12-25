import React, { useMemo, useRef, useState } from "react";
import { PanResponder, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MAX_CONTENT_WIDTH } from "../../lib/layout";
import { motion } from "../motion";

export const FACE = 56;
export const CORNER_GUTTER = 16;
/** Clears the tab bar, and a chat's composer on screens without one. */
const ABOVE_BAR = 78;
/** Community's new-post button sits in the same corner. */
const ABOVE_FAB = 170;

export type CornerSide = "left" | "right";

/** Where the person last dragged Nura, kept for the session: resting and talking share it. */
const spot: { side: CornerSide; y: number } = { side: "right", y: 0 };

/**
 * Nura's place in the bottom corner, above every screen: drag the face up
 * either side and it stays there. `around` draws what hangs off it (bubble, ×).
 */
export function CornerSpot({
  around,
  children,
  pathname,
}: {
  around?: (side: CornerSide, columnWidth: number) => React.ReactNode;
  children: React.ReactNode;
  pathname: string;
}) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  // Screens are a centred column on wide windows (lib/layout.ts).
  const width = Math.min(window.width, MAX_CONTENT_WIDTH);
  const onFeed = pathname === "/community" || pathname === "/forum";
  const bottom = Math.max(insets.bottom, 12) + (onFeed ? ABOVE_FAB : ABOVE_BAR);
  const limits = useRef({ travel: 0, maxUp: 0 });
  limits.current = {
    travel: width - FACE - CORNER_GUTTER * 2,
    maxUp: Math.max(0, window.height - bottom - FACE - insets.top - 80),
  };

  const [side, setSide] = useState<CornerSide>(spot.side);
  const x = useSharedValue(spot.side === "left" ? -limits.current.travel : 0);
  const y = useSharedValue(spot.y);
  const responder = useMemo(() => {
    const restX = () => (spot.side === "left" ? -limits.current.travel : 0);
    const settle = () => {
      x.value = withSpring(restX(), motion.spring);
      y.value = withSpring(spot.y, motion.spring);
      setSide(spot.side);
    };
    // A tap stays a tap: only a real move drags.
    const moved = (_: unknown, g: { dx: number; dy: number }) => Math.hypot(g.dx, g.dy) > 8;
    return PanResponder.create({
      onMoveShouldSetPanResponder: moved,
      onMoveShouldSetPanResponderCapture: moved,
      onPanResponderMove: (_, g) => {
        x.value = restX() + g.dx;
        y.value = spot.y + g.dy;
      },
      onPanResponderRelease: (_, g) => {
        const nextY = Math.min(0, Math.max(-limits.current.maxUp, spot.y + g.dy));
        spot.side = restX() + g.dx < -limits.current.travel / 2 ? "left" : "right";
        spot.y = nextY;
        settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [x, y]);
  const position = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));

  return (
    // Full-size and clipped, so the rings can't widen the page on web.
    <View pointerEvents="box-none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, overflow: "hidden", zIndex: 50, elevation: 12 }}>
      <Animated.View
        pointerEvents="box-none"
        style={[{ position: "absolute", right: (window.width - width) / 2 + CORNER_GUTTER, bottom, width: FACE, height: FACE }, position]}
      >
        <View {...responder.panHandlers} style={{ position: "absolute", left: 0, top: 0, width: FACE, height: FACE, alignItems: "center", justifyContent: "center" }}>
          {children}
        </View>
        {around?.(side, width)}
      </Animated.View>
    </View>
  );
}
