// App code's `import ... from "react-native"` resolves here (see metro.config.js).
// Text, TextInput and TouchableOpacity labels are drawn in the app's language
// (lib/i18n); <Text userText> is left as written.
// Everything else passes through untouched. Text and TextInput also get
// Manrope as their default font (and Text, display tracking at 20px+), and TouchableOpacity, whose default press
// dim (0.2) is a harsh flash; an explicit activeOpacity still wins. React 19 ignores `defaultProps` on function
// components, so `Text.defaultProps = { style: ... }` no longer does anything,
// and any Text without an explicit `fontFamily` rendered in Roboto/SF.
// An explicit fontFamily in `style` still wins, since it comes after the default.
// Written as JSX on purpose: NativeWind's JSX runtime then turns `className` on
// the inner Text into styles, exactly as it did before.
import React from "react";
import * as RN from "react-native";
import { hasDevanagari, translateText, type AppLanguage } from "./i18n";
import { useAppLanguage } from "./language";

const DEFAULT_FONT = { fontFamily: "Manrope" };

// Headings and big numbers (20px and up) track a little tighter, which is
// what makes Manrope read as display type rather than enlarged body text.
// Only when the caller set no letterSpacing of its own.
function displayTracking(style: RN.StyleProp<RN.TextStyle>) {
  const flat = RN.StyleSheet.flatten(style);
  if (!flat || flat.letterSpacing !== undefined || typeof flat.fontSize !== "number" || flat.fontSize < 20) return null;
  return { letterSpacing: -Math.min(1, Math.round(flat.fontSize * 0.02 * 10) / 10) };
}

/** Children in the app's language. Pieces like {count} days are joined first, so they match as one sentence. */
function translateChildren(children: React.ReactNode, language: AppLanguage): React.ReactNode {
  if (typeof children === "string") return translateText(children, language);
  if (!Array.isArray(children)) return children;
  if (children.every((c) => c == null || typeof c === "boolean" || typeof c === "string" || typeof c === "number")) {
    return translateText(children.filter((c) => c != null && typeof c !== "boolean").join(""), language);
  }
  return React.Children.map(children, (c) => (typeof c === "string" ? translateText(c, language) : c));
}

// Hindi letters hang from a top line and carry marks above and below: tight
// tracking runs them together and a tight line height cuts the marks off.
function hindiStyle(style: RN.StyleProp<RN.TextStyle>) {
  const flat = RN.StyleSheet.flatten(style);
  const size = typeof flat?.fontSize === "number" ? flat.fontSize : 14;
  const tight = typeof flat?.lineHeight === "number" && flat.lineHeight < size * 1.4;
  return { letterSpacing: 0, ...(tight ? { lineHeight: Math.round(size * 1.4) } : null) };
}

type TextProps = React.ComponentProps<typeof RN.Text> & { userText?: boolean };

function Text({ userText, ...props }: TextProps) {
  const language = useAppLanguage();
  const english = language === "en" || userText;
  const children = english ? props.children : translateChildren(props.children, language);
  const hindi = !english && (Array.isArray(children) ? children : [children]).some((c) => typeof c === "string" && hasDevanagari(c));
  return (
    <RN.Text
      {...props}
      accessibilityLabel={props.accessibilityLabel && !english ? translateText(props.accessibilityLabel, language) : props.accessibilityLabel}
      style={[DEFAULT_FONT, props.style, displayTracking(props.style), hindi ? hindiStyle(props.style) : null]}
    >
      {children}
    </RN.Text>
  );
}
Text.displayName = "Text";

function TextInput(props: React.ComponentProps<typeof RN.TextInput>) {
  const language = useAppLanguage();
  return (
    <RN.TextInput
      {...props}
      placeholder={props.placeholder ? translateText(props.placeholder, language) : props.placeholder}
      accessibilityLabel={props.accessibilityLabel ? translateText(props.accessibilityLabel, language) : props.accessibilityLabel}
      style={[DEFAULT_FONT, props.style]}
    />
  );
}
TextInput.displayName = "TextInput";
// Static helper some code reaches for (TextInput.State.currentlyFocusedInput()).
// Read lazily: this file can load while React Native's TextInput module is
// still loading (the order depends on the bundle), and reading it here then
// throws "Cannot read property 'State' of undefined" at launch.
Object.defineProperty(TextInput, "State", { get: () => RN.TextInput.State, enumerable: true });

// One soft dim for every tap that doesn't pick its own.
const DEFAULT_ACTIVE_OPACITY = 0.7;

function TouchableOpacity(props: React.ComponentProps<typeof RN.TouchableOpacity>) {
  const language = useAppLanguage();
  return (
    <RN.TouchableOpacity
      activeOpacity={DEFAULT_ACTIVE_OPACITY}
      {...props}
      accessibilityLabel={props.accessibilityLabel ? translateText(props.accessibilityLabel, language) : props.accessibilityLabel}
    />
  );
}
TouchableOpacity.displayName = "TouchableOpacity";

const overrides: Record<string, unknown> = { Text, TextInput, TouchableOpacity };

// A plain copy, not a Proxy: `import * as X` copies properties by descriptor,
// and a Proxy may not describe a locked property (as react-native-web's are in
// dev) differently from its target. Getters stay getters, so React Native's
// modules still load only when used.
const shim = {};
for (const key of Object.getOwnPropertyNames(RN)) {
  if (key in overrides) continue;
  const own = Object.getOwnPropertyDescriptor(RN, key)!;
  Object.defineProperty(shim, key, { get: () => (RN as Record<string, unknown>)[key], enumerable: own.enumerable, configurable: true });
}
for (const [key, value] of Object.entries(overrides)) {
  Object.defineProperty(shim, key, { value, enumerable: true, configurable: true });
}
module.exports = shim;
