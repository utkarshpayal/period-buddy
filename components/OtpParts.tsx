import React, { useEffect, useRef, useState } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { PASSWORD_RULES } from "../lib/password";
import { Icon } from "./Icon";
import { useTheme } from "./theme";
import { withAlpha } from "./ui-tokens";

export const OTP_LENGTH = 6;
const RESEND_AFTER_MS = 30_000; // the backend's OTP_RESEND_COOLDOWN_SECONDS

/** Title and one line for a step of a sheet that asks for a code or password. */
export function StepHeading({ title, body, email }: { title: string; body: string; email?: string }) {
  const { colors, fonts } = useTheme();
  const text = { fontSize: 15, lineHeight: 22, color: colors.mutedText, fontFamily: fonts.body } as const;
  return (
    <View style={{ gap: 6 }}>
      <Text accessibilityRole="header" style={{ fontSize: 22, lineHeight: 30, fontWeight: "700", letterSpacing: -0.5, color: colors.foreground, fontFamily: fonts.heading }}>
        {title}
      </Text>
      <Text style={text}>{body}</Text>
      {email ? <Text userText style={{ ...text, fontWeight: "700", color: colors.foreground }}>{email}</Text> : null}
    </View>
  );
}

/**
 * Six boxes over one real text field, so pasting, backspace and the
 * keyboard's "code from Mail" suggestion all just work. Calls `onComplete` as
 * the last digit goes in. Raise `errorKey` after a wrong code to shake it.
 */
export function CodeInput({
  value,
  onChange,
  onComplete,
  errorKey = 0,
  disabled,
}: {
  value: string;
  onChange: (code: string) => void;
  onComplete?: (code: string) => void;
  errorKey?: number;
  disabled?: boolean;
}) {
  const { colors, fonts } = useTheme();
  const reduceMotion = useReducedMotion();
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const x = useSharedValue(0);

  // After the sheet has slid up: Android ignores a focus while it opens.
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 350);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!errorKey) return;
    input.current?.focus();
    if (!reduceMotion) x.value = withSequence(...[-8, 8, -5, 5, 0].map((to) => withTiming(to, { duration: 55 })));
  }, [errorKey, reduceMotion, x]);
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const change = (text: string) => {
    const code = text.replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (code === value) return;
    onChange(code);
    if (code.length === OTP_LENGTH) onComplete?.(code);
  };

  const wrong = errorKey > 0 && value === "";
  return (
    <Animated.View style={[{ height: 60, opacity: disabled ? 0.6 : 1 }, shake]}>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden className="flex-row" style={{ gap: 8, height: 60 }}>
        {Array.from({ length: OTP_LENGTH }, (_, i) => {
          const active = focused && i === Math.min(value.length, OTP_LENGTH - 1);
          return (
            <View
              key={i}
              className="flex-1 items-center justify-center"
              style={{
                borderRadius: 16,
                borderCurve: "continuous",
                borderWidth: 1.5,
                borderColor: wrong ? colors.danger : active || value[i] ? colors.primary : colors.border,
                backgroundColor: colors.surface,
                boxShadow: active ? `0 0 0 4px ${withAlpha(wrong ? colors.danger : colors.primary, 0.14)}` : undefined,
              }}
            >
              <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 24, fontWeight: "800", fontVariant: ["tabular-nums"], color: colors.foreground, fontFamily: fonts.mono }}>
                {value[i] ?? ""}
              </Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={input}
        accessibilityLabel="6-digit code"
        value={value}
        onChangeText={change}
        editable={!disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        caretHidden
        selectionColor="transparent"
        className="outline-none"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, color: "transparent", backgroundColor: "transparent", fontSize: 16, textAlign: "center" }}
      />
    </Animated.View>
  );
}

/** "Didn't get the code?" with a 30 s wait between sends. A deadline, not a counter: timers stop in the background. */
export function ResendCode({ onResend, disabled }: { onResend: () => Promise<boolean>; disabled?: boolean }) {
  const { colors, fonts } = useTheme();
  const [availableAt, setAvailableAt] = useState(() => Date.now() + RESEND_AFTER_MS);
  const [sending, setSending] = useState(false);
  const [, tick] = useState(0);
  const wait = Math.max(0, Math.ceil((availableAt - Date.now()) / 1000));

  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const send = async () => {
    setSending(true);
    const sent = await onResend();
    setSending(false);
    if (sent) setAvailableAt(Date.now() + RESEND_AFTER_MS);
  };

  const off = wait > 0 || sending || Boolean(disabled);
  const text = { fontSize: 14, lineHeight: 20, fontFamily: fonts.body } as const;
  return (
    <View className="flex-row flex-wrap items-center justify-center" style={{ columnGap: 6 }}>
      <Text style={{ ...text, color: colors.mutedText }}>Didn&apos;t get the code?</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: off }} onPress={send} disabled={off} hitSlop={{ top: 14, bottom: 14 }}>
        <Text style={{ ...text, fontWeight: "700", fontVariant: ["tabular-nums"], color: off ? colors.mutedText : colors.primaryDark }}>
          {sending ? "Sending…" : wait > 0 ? `Resend in ${wait}s` : "Resend code"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/** What a new password still needs, ticked off while typing. */
export function PasswordRules({ password }: { password: string }) {
  const { colors, fonts } = useTheme();
  return (
    <View className="flex-row flex-wrap" style={{ gap: 6 }}>
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <View
            key={rule.id}
            accessible
            accessibilityLabel={`${rule.label}: ${met ? "done" : "missing"}`}
            className="flex-row items-center rounded-full"
            style={{ gap: 4, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: met ? colors.successLight : colors.surface, borderWidth: 1, borderColor: met ? colors.successLight : colors.border }}
          >
            <Icon set="ion" name={met ? "checkmark-circle" : "ellipse-outline"} size={13} color={met ? colors.success : colors.mutedText} />
            <Text style={{ fontSize: 13.5, fontWeight: "700", color: met ? colors.success : colors.mutedText, fontFamily: fonts.body }}>{rule.label}</Text>
          </View>
        );
      })}
    </View>
  );
}
