import { Link, useLocalSearchParams, useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../../components/auth-context";
import {
  AuthDivider,
  AuthField,
  AuthPrimaryButton,
  AuthScreen,
} from "../../components/auth-ui";
import { ForgotPasswordSheet } from "../../components/ForgotPasswordSheet";
import { GoogleSignInButton } from "../../components/GoogleSignInButton";
import { Loader } from "../../components/Loader";
import { useTheme } from "../../components/theme";
import { connectPartnerAndResolveRoute, loginUser } from "../../lib/auth";
import type { AuthUser } from "../../lib/api";
import { alert } from "../../lib/alert";
import { getFriendlyErrorMessage } from "../../lib/api";
import { showErrorToast, showToast } from "../../lib/toast";

export default function Login() {
  const router = useRouter();
  const { partnerCode } = useLocalSearchParams<{ partnerCode?: string }>();
  const { signIn, updateUser } = useAuth();
  const { colors, fonts } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const passwordRef = useRef<TextInput>(null);


  // After a successful login (password or Google), finish connecting the
  // pending partner invite code (if any) and route based on the resolved
  // partner role instead of always landing on the normal dashboard.
  async function finishSignIn(user: AuthUser | undefined, fallbackEmail?: string) {
    const { connectError, partnerRole, destination } =
      await connectPartnerAndResolveRoute(partnerCode);

    // A modal alert survives this screen unmounting on the router.replace()
    // below — an inline error would just flash and
    // disappear, leaving no trace of why the partner connection failed.
    if (connectError) {
      alert("Couldn't connect as a partner", connectError);
    }

    updateUser({
      ...(user ?? (fallbackEmail ? { email: fallbackEmail } : {})),
      partnerRole,
    } as AuthUser);
    // Same as signup: drop the welcome/login screens underneath, so Back
    // can't return to them after signing in.
    if (router.canDismiss()) router.dismissAll();
    router.replace(destination);
  }

  async function handleGoogleSignInSuccess({ token, user }: { token: string; user: AuthUser }) {
    try {
      await signIn({ token, user });
      await finishSignIn(user);
    } catch (error) {
      setIsGoogleBusy(false);
      showErrorToast(
        getFriendlyErrorMessage(error),
      );
    }
  }

  function handlePasswordReset(session: { token: string; user: AuthUser }) {
    setIsResetting(false);
    setIsGoogleBusy(true);
    showToast("Password changed.", { variant: "success" });
    handleGoogleSignInSuccess(session);
  }

  async function handleLogin() {

    if (!email.trim() || !password) {
      showErrorToast("Please enter your email and password.");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await loginUser({
        email: email.trim().toLowerCase(),
        password,
      });

      if (!response.token) {
        showErrorToast("Login succeeded, but no auth token was returned.");
        return;
      }

      const user = response.data ?? response.user;
      const isProfileComplete =
        response.isProfileComplete ?? user?.isProfileComplete;
      const normalizedEmail = email.trim().toLowerCase();

      await signIn({
        token: response.token,
        user: user
          ? { ...user, isProfileComplete }
          : { email: normalizedEmail, isProfileComplete },
      });
      await finishSignIn(user, normalizedEmail);
    } catch (error) {
      showErrorToast(
        getFriendlyErrorMessage(error),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <AuthScreen title="Welcome back" subtitle="Pick up right where you left off.">
        {/* Card-free field stack */}
        <View style={{ gap: 14 }}>
          <AuthField
            icon="mail-outline"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={setEmail}
            onSubmitEditing={() => passwordRef.current?.focus()}
            placeholder="Email address"
            returnKeyType="next"
            submitBehavior="submit"
            textContentType="emailAddress"
            value={email}
          />

          <AuthField
            ref={passwordRef}
            icon="lock-closed-outline"
            isPassword
            onChangeText={setPassword}
            onSubmitEditing={handleLogin}
            placeholder="Password"
            returnKeyType="done"
            textContentType="password"
            value={password}
          />
        </View>

        <TouchableOpacity
          className="mt-3 mb-5 self-end"
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => setIsResetting(true)}
        >
          <Text
            style={{
              fontSize: 13,
              fontWeight: "700",
              color: colors.primary,
              fontFamily: fonts.body,
            }}
          >
            Forgot password?
          </Text>
        </TouchableOpacity>

        <View>
          <AuthPrimaryButton
            isLoading={isSubmitting}
            label="Log in"
            loadingLabel="Logging in..."
            onPress={handleLogin}
          />
        </View>

        <AuthDivider />

        <GoogleSignInButton
          disabled={isSubmitting}
          onBusyChange={setIsGoogleBusy}
          onError={showErrorToast}
          onSuccess={handleGoogleSignInSuccess}
        />

        {/* Bottom Sign Up text */}
        <View className="flex-row justify-center mt-7">
          <Text
            style={{ fontSize: 13, color: colors.mutedText, fontFamily: fonts.body }}
          >
            New to Nura?{" "}
          </Text>
          <Link
            href={{
              pathname: "/(tabs)/signup",
              params: partnerCode ? { partnerCode } : undefined,
            }}
            asChild
          >
            <TouchableOpacity>
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: "800",
                  color: colors.primary,
                  fontFamily: fonts.body,
                }}
              >
                Sign up
              </Text>
            </TouchableOpacity>
          </Link>
        </View>

        {/* Partner Connect Link */}
        <Link href="/(tabs)/partner-connect" asChild>
          <TouchableOpacity
            className="mt-4 flex-row justify-center items-center"
            accessibilityRole="link"
            hitSlop={{ top: 12, bottom: 12 }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: "700",
                color: colors.mutedText,
                fontFamily: fonts.body,
              }}
            >
              Joining a partner? Use your invite code
            </Text>
          </TouchableOpacity>
        </Link>
      </AuthScreen>

      <ForgotPasswordSheet visible={isResetting} initialEmail={email} onClose={() => setIsResetting(false)} onDone={handlePasswordReset} />

      {/* While credentials are verified and the partner role is resolved,
          cover the form with the branded loader instead of leaving the
          login page on screen until navigation happens. Rendered as an
          overlay (not an early return) so the form — and the Google
          button's in-flight handler — stay mounted underneath. */}
      {isSubmitting || isGoogleBusy ? (
        <View style={StyleSheet.absoluteFill}>
          <Loader fullscreen label="Signing you in…" />
        </View>
      ) : null}
    </View>
  );
}
