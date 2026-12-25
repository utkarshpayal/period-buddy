import React, { useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError, authApi, getFriendlyErrorMessage, type AuthUser } from "../lib/api";
import { isStrongPassword } from "../lib/password";
import { showErrorToast, showToast } from "../lib/toast";
import { AuthField } from "./auth-ui";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import { CodeInput, OTP_LENGTH, PasswordRules, ResendCode, StepHeading } from "./OtpParts";

type Props = {
  visible: boolean;
  /** What's typed on the login form, so it needn't be typed twice. */
  initialEmail: string;
  onClose: () => void;
  /** The new password is set and this is a fresh session. */
  onDone: (result: { token: string; user: AuthUser }) => void;
};

/**
 * Login → Forgot password?: email → emailed code → new password, then signed
 * in. The server never says whether an address has an account, so neither
 * does the copy.
 */
export function ForgotPasswordSheet({ visible, onClose, ...rest }: Props) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  return (
    <BottomSheet visible={visible} onClose={() => (busy ? undefined : onClose())} animateOutBeforeClose={false} avoidKeyboard>
      <View style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        {visible ? <ForgotForm {...rest} busy={busy} setBusy={setBusy} /> : <View style={{ height: 260 }} />}
      </View>
    </BottomSheet>
  );
}

function ForgotForm({ initialEmail, onDone, busy, setBusy }: Pick<Props, "initialEmail" | "onDone"> & { busy: boolean; setBusy: (value: boolean) => void }) {
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const busyRef = useRef(false);
  const address = email.trim().toLowerCase();

  /** One request at a time; true when it went through. A refused code goes back to empty boxes. */
  const run = async (job: () => Promise<void>) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      await job();
      return true;
    } catch (error) {
      showErrorToast(getFriendlyErrorMessage(error));
      if (step !== "email" && error instanceof ApiError && error.status === 400) {
        setCode("");
        setStep("code");
        setErrorKey((n) => n + 1);
      }
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const sendCode = () => {
    if (!/^\S+@\S+\.\S+$/.test(address)) return showErrorToast("Please enter a valid email address.");
    return run(async () => {
      await authApi.requestPasswordReset(address);
      setCode("");
      setErrorKey(0);
      setStep("code");
    });
  };

  const resend = () =>
    run(async () => {
      await authApi.requestPasswordReset(address);
      setCode("");
      showToast("New code sent.", { variant: "success" });
    });

  const checkCode = (value: string) => {
    if (value.length !== OTP_LENGTH) return showErrorToast("Enter the full 6-digit code.");
    return run(async () => {
      await authApi.verifyPasswordReset(address, value);
      setStep("password");
    });
  };

  const save = () => {
    if (!isStrongPassword(password)) return showErrorToast("Your password needs a few more things — see the checklist.");
    return run(async () => {
      const { token, data } = await authApi.resetPassword(address, code, password);
      if (!token || !data) throw new Error("Something went wrong. Please try again.");
      onDone({ token, user: data });
    });
  };

  if (step === "email") {
    return (
      <View style={{ gap: 18 }}>
        <StepHeading title="Forgot password?" body="We'll email you a code to set a new one." />
        <AuthField
          key="email"
          icon="mail-outline"
          placeholder="Email address"
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={sendCode}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="send"
        />
        <Button label="Email me a code" onPress={sendCode} loading={busy} fullWidth />
      </View>
    );
  }

  if (step === "code") {
    return (
      <View style={{ gap: 18 }}>
        <StepHeading title="Check your email" body="If this email has a Nura account, a 6-digit code is on its way. Look in spam too." email={address} />
        <CodeInput value={code} onChange={setCode} onComplete={checkCode} errorKey={errorKey} disabled={busy} />
        <Button label="Continue" onPress={() => checkCode(code)} loading={busy} fullWidth />
        <ResendCode onResend={resend} disabled={busy} />
        <Button label="Use a different email" variant="ghost" size="md" onPress={() => setStep("email")} disabled={busy} />
      </View>
    );
  }

  return (
    <View style={{ gap: 18 }}>
      <StepHeading title="Set a new password" body="You'll be signed out on your other devices." />
      <View style={{ gap: 10 }}>
        <AuthField
          key="password"
          icon="lock-closed-outline"
          isPassword
          autoFocus
          placeholder="New password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={save}
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
        />
        <PasswordRules password={password} />
      </View>
      <Button label="Save and log in" onPress={save} loading={busy} fullWidth />
    </View>
  );
}
