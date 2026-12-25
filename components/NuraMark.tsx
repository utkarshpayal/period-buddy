import React from "react";
import Svg, { Circle, Path } from "react-native-svg";
import { useTheme } from "./theme";

/**
 * The Nura logo mark ("Embrace"), drawn as vectors so it stays sharp at any
 * size. `size` is its height; `onBerry` is for a berry surface in either theme. Light theme uses the colour logo, dark the
 * reversed one (assets/images/brand/source/nura-embrace-symbol-*.svg).
 */
export function NuraMark({ size = 32, onBerry }: { size?: number; onBerry?: boolean }) {
  const { isDark } = useTheme();
  const body = isDark || onBerry ? "#F2A0B4" : "#C2416F";

  return (
    <Svg width={(size * 360) / 446} height={size} viewBox="76 26 360 446">
      <Path
        fill={body}
        d="M243.15 130.34C202.47 188.32 168 238.78 168 304C168 343.46 193.97 376.85 229.75 388.02Q207.97 399.04 181.34 400.78Q143.14 403.28 110.67 385.69L89.99 374.49C81.01 355.52 76 334.48 76 312C76 209.71 165.7 146.9 243.15 130.34Z"
      />
      <Path
        fill="#FF8A73"
        d="M250.67 391.84C252.43 391.95 254.21 392 256 392C304.6 392 344 352.6 344 304C344 238.78 309.53 188.32 268.85 130.34C346.3 146.9 436 209.71 436 312C436 404 358 472 262 472C196 472 138 446 104 398C150.01 422.92 208.88 420.28 250.67 391.84Z"
      />
      <Circle cx={256} cy={72} r={46} fill={body} />
    </Svg>
  );
}
