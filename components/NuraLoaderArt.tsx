import LottieView from "lottie-react-native";
import React from "react";
import { useReducedMotion } from "react-native-reanimated";
import { useTheme } from "./theme";

// Made from assets/loaders/*.svg by scripts/generate-loader-lottie.py.
const ON_LIGHT = require("../assets/animations/nura-loader-on-light.json");
const ON_BRAND = require("../assets/animations/nura-loader-on-brand.json");

/** The logo's arms drawing themselves in and out; `size` is the height. Under reduced motion, the whole logo, still. */
export function NuraLoaderArt({ size }: { size: number }) {
  const { isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  return (
    <LottieView
      key={isDark ? "dark" : "light"}
      source={isDark ? ON_BRAND : ON_LIGHT}
      autoPlay={!reduceMotion}
      progress={reduceMotion ? 0.46 : undefined}
      loop={!reduceMotion}
      style={{ width: (size * 340) / 412, height: size }}
    />
  );
}
