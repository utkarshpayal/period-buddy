import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { forwardRef, useState } from "react";
import {
  StatusBar,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LanguageToggle } from "./LanguageToggle";
import { fadeIn } from "./motion";
import { withAlpha } from "./ui-tokens";
import { useTheme } from "./theme";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { NuraMark } from "./NuraMark";

/** Berry in both themes, like the welcome screen the person just came from. */
const BERRY = "#2B0A1C";

/**
 * Shell of the login and signup screens: a berry top with the logo, title and
 * language switch, and the form on a sheet that fills the rest of the screen.
 */
export function AuthScreen({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const router = useRouter();
  const { colors, fonts } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const short = height < 700;

  return (
    <View style={{ flex: 1, backgroundColor: BERRY }}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <KeyboardAwareScrollView
        bottomOffset={24}
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 6 }}>
          <TouchableOpacity
            hitSlop={5}
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha("#FFFFFF", 0.12) }}
          >
            <Icon set="ion" name="chevron-back" size={18} color="#FFFFFF" />
          </TouchableOpacity>
          <LanguageToggle onBerry />
        </View>

        <Animated.View entering={fadeIn} style={{ paddingHorizontal: 24, paddingTop: short ? 14 : 28, paddingBottom: short ? 20 : 28 }}>
          <NuraMark size={short ? 36 : 48} onBerry />
          <Text
            accessibilityRole="header"
            style={{ marginTop: short ? 12 : 18, fontSize: short ? 28 : 32, lineHeight: short ? 34 : 39, fontWeight: "700", letterSpacing: -1.1, color: "#FFFFFF", fontFamily: fonts.heading }}
          >
            {title}
          </Text>
          <Text style={{ marginTop: 6, fontSize: 15, lineHeight: 22, color: withAlpha("#FFFFFF", 0.74), fontFamily: fonts.body }}>{subtitle}</Text>
        </Animated.View>

        <View
          style={{
            flexGrow: 1,
            alignItems: "center",
            backgroundColor: colors.background,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            borderCurve: "continuous",
            paddingHorizontal: 24,
            paddingTop: 28,
            paddingBottom: insets.bottom + 28,
          }}
        >
          <View style={{ width: "100%", maxWidth: 440 }}>{children}</View>
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

type AuthFieldProps = TextInputProps & {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  isPassword?: boolean;
};

/** Text field with a left icon, focus ring, and optional password-visibility toggle. */
export const AuthField = forwardRef<TextInput, AuthFieldProps>(function AuthField(
  { icon, isPassword, style, ...inputProps },
  ref,
) {
  const { colors, fonts } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isSecure, setIsSecure] = useState(Boolean(isPassword));

  return (
    <View
      className="w-full flex-row items-center"
      style={{
        backgroundColor: colors.surface,
        borderColor: isFocused ? colors.primary : colors.border,
        // Same border width either way so focusing never nudges the text;
        // the focus halo is a spread shadow outside the field.
        borderWidth: 1.5,
        borderRadius: 16,
        borderCurve: "continuous",
        height: 56,
        paddingHorizontal: 16,
        boxShadow: isFocused ? `0 0 0 4px ${withAlpha(colors.primary, 0.14)}` : undefined,
      }}
    >
      <Icon set="ion"
        name={icon}
        size={18}
        color={isFocused ? colors.primary : colors.mutedText}
        style={{ marginRight: 12 }}
      />
      <TextInput
        // Screen readers announce only the typed value once a field is filled,
        // so the placeholder doubles as the field's name unless one is passed.
        accessibilityLabel={typeof inputProps.placeholder === "string" ? inputProps.placeholder : undefined}
        {...inputProps}
        ref={ref}
        placeholderTextColor={colors.mutedText}
        secureTextEntry={isPassword ? isSecure : undefined}
        className="flex-1 outline-none font-semibold"
        style={[
          { height: "100%", paddingVertical: 0, fontSize: 15, color: colors.foreground, fontFamily: fonts.body },
          style,
        ]}
        onFocus={(e) => {
          setIsFocused(true);
          inputProps.onFocus?.(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          inputProps.onBlur?.(e);
        }}
      />
      {isPassword ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isSecure ? "Show password" : "Hide password"}
          hitSlop={15}
          onPress={() => setIsSecure((value) => !value)}
        >
          <Icon set="ion"
            name={isSecure ? "eye-outline" : "eye-off-outline"}
            size={17}
            color={colors.mutedText}
          />
        </TouchableOpacity>
      ) : null}
    </View>
  );
});

type AuthPrimaryButtonProps = {
  disabled?: boolean;
  isLoading?: boolean;
  label: string;
  loadingLabel?: string;
  onPress: () => void;
};

/** Primary call-to-action button used for the main auth action. */
export function AuthPrimaryButton({
  disabled,
  isLoading,
  label,
  loadingLabel,
  onPress,
}: AuthPrimaryButtonProps) {
  return (
    <Button
      label={loadingLabel && isLoading ? loadingLabel : label}
      onPress={onPress}
      disabled={disabled && !isLoading}
      loading={isLoading}
      fullWidth
    />
  );
}

/** "or" divider between password auth and Google sign-in. */
export function AuthDivider({ label = "or" }: { label?: string }) {
  const { colors, fonts } = useTheme();

  return (
    <View className="flex-row items-center" style={{ marginVertical: 18 }}>
      <View className="h-[1px] flex-1" style={{ backgroundColor: colors.border }} />
      <Text
        className="mx-3 font-semibold"
        style={{ fontSize: 13.5, color: colors.mutedText, fontFamily: fonts.body }}
      >
        {label}
      </Text>
      <View className="h-[1px] flex-1" style={{ backgroundColor: colors.border }} />
    </View>
  );
}
