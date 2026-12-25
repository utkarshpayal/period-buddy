import React from "react";
import { Image } from "react-native";
import { useTheme } from "./theme";

// Browsers play the SVG's own CSS animation (and its reduced-motion version).
const ON_LIGHT = require("../assets/loaders/nura-loader-on-light.svg");
const ON_BRAND = require("../assets/loaders/nura-loader-on-brand.svg");

export function NuraLoaderArt({ size }: { size: number }) {
  const { isDark } = useTheme();
  return (
    <Image
      source={isDark ? ON_BRAND : ON_LIGHT}
      resizeMode="contain"
      style={{ width: (size * 340) / 412, height: size }}
    />
  );
}
