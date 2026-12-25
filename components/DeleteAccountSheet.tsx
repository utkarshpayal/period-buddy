import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { authApi, getFriendlyErrorMessage } from "../lib/api";
import { alert } from "../lib/alert";
import { showErrorToast, showToast } from "../lib/toast";
import { useAuth } from "./auth-context";
import { AuthField } from "./auth-ui";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import { CodeInput, ResendCode } from "./OtpParts";
import { AppModalHost } from "./modals/AppModalHost";
import { useTheme } from "./theme";

/**
 * Privacy → Delete account. Asks for the password, or for a code sent to the
 * account's email (Google accounts have no password). The two differ on the
 * server: a password deletion erases the data 30 days later, the emailed code
 * erases it straight away, so each says which.
 */
export function DeleteAccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, fonts } = useTheme();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const google = user?.authProvider === "google";
  const [byCode, setByCode] = useState(google);
  const [codeSent, setCodeSent] = useState(false);
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    setByCode(google);
    setCodeSent(false);
    setSecret("");
  }, [visible, google]);

  const email = user?.email ?? "";

  async function run(job: () => Promise<void>) {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    Keyboard.dismiss();
    try {
      await job();
      return true;
    } catch (error) {
      showErrorToast(getFriendlyErrorMessage(error));
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const sendCode = () =>
    run(async () => {
      await authApi.requestAccountDeletion(email);
      setSecret("");
      setCodeSent(true);
    });

  const remove = () =>
    run(async () => {
      if (byCode) await authApi.confirmAccountDeletion(email, secret.trim());
      else await authApi.deleteAccount(secret);
      onClose();
      await signOut();
      router.replace("/login");
      showToast("Your account is deleted.");
    });

  const confirm = () => {
    if (!secret.trim()) return showErrorToast(byCode ? "Enter the code from your email." : "Enter your password.");
    alert("Delete your account?", "This can't be undone.", [
      { text: "Keep my account", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: remove },
    ]);
  };

  const text = { fontSize: 15, lineHeight: 22, color: colors.mutedText, fontFamily: fonts.body } as const;
  return (
    <BottomSheet visible={visible} onClose={() => (busy ? undefined : onClose())} animateOutBeforeClose={false} avoidKeyboard overlay={visible ? <AppModalHost inline /> : null}>
      <View style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 16) + 4, gap: 14 }}>
        <Text accessibilityRole="header" style={{ fontSize: 20, lineHeight: 28, fontWeight: "700", letterSpacing: -0.5, color: colors.foreground, fontFamily: fonts.heading }}>
          Delete account
        </Text>
        <Text style={text}>
          {byCode
            ? "Your logs, chats and documents are erased straight away and can't be brought back."
            : "You're signed out at once. Your logs, chats and documents are erased for good after 30 days."}
        </Text>
        {byCode && !codeSent ? (
          <>
            <Text style={text}>{"We'll email a code to confirm it's you:"}</Text>
            <Text userText style={{ ...text, fontWeight: "700", color: colors.foreground }}>{email}</Text>
            <Button label="Email me a code" onPress={sendCode} loading={busy} fullWidth />
          </>
        ) : (
          <>
            {byCode ? (
              <CodeInput value={secret} onChange={setSecret} disabled={busy} />
            ) : (
              <AuthField key="password" icon="lock-closed-outline" isPassword placeholder="Password" value={secret} onChangeText={setSecret} autoCapitalize="none" autoComplete="current-password" />
            )}
            <Button label="Delete my account" variant="danger" onPress={confirm} loading={busy} fullWidth />
          </>
        )}
        {!google && !byCode ? (
          <Button label="I don't have a password" variant="ghost" size="md" onPress={() => { setByCode(true); setSecret(""); }} disabled={busy} />
        ) : byCode && codeSent ? (
          <ResendCode onResend={sendCode} disabled={busy} />
        ) : null}
      </View>
    </BottomSheet>
  );
}
