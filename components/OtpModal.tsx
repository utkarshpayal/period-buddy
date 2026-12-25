import React, { useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError, getFriendlyErrorMessage } from "../lib/api";
import { resendOtp, verifyOtp } from "../lib/auth";
import { showErrorToast, showToast } from "../lib/toast";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import { CodeInput, OTP_LENGTH, ResendCode, StepHeading } from "./OtpParts";

type OtpModalProps = {
  email: string;
  onClose: () => void;
  onVerified: (result: { token: string; user: Record<string, unknown> }) => void;
  visible: boolean;
};

/** Signup's "check your email" sheet. The code is checked as soon as the sixth digit is in. */
export function OtpModal({ email, onClose, onVerified, visible }: OtpModalProps) {
  const insets = useSafeAreaInsets();
  const [verifying, setVerifying] = useState(false);
  return (
    <BottomSheet visible={visible} onClose={() => (verifying ? undefined : onClose())} animateOutBeforeClose={false} avoidKeyboard>
      <View style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        {/* Mounted per opening, so the boxes and the resend wait start afresh. */}
        {visible ? <OtpForm email={email} onClose={onClose} onVerified={onVerified} verifying={verifying} setVerifying={setVerifying} /> : <View style={{ height: 300 }} />}
      </View>
    </BottomSheet>
  );
}

function OtpForm({
  email,
  onClose,
  onVerified,
  verifying,
  setVerifying,
}: Omit<OtpModalProps, "visible"> & { verifying: boolean; setVerifying: (value: boolean) => void }) {
  const [code, setCode] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  // A ref, so the last digit and a tap on the button verify once.
  const busy = useRef(false);

  const verify = async (value: string) => {
    if (busy.current) return;
    if (value.length !== OTP_LENGTH) return showErrorToast("Enter the full 6-digit code.");
    busy.current = true;
    setVerifying(true);
    try {
      const { token, data } = await verifyOtp({ email, otp: value });
      if (!token || !data) throw new Error("Something went wrong. Please try again.");
      onVerified({ token, user: data });
    } catch (error) {
      showErrorToast(getFriendlyErrorMessage(error));
      // A wrong code clears the boxes; a dropped connection keeps it to try again.
      if (error instanceof ApiError && error.status === 400) {
        setCode("");
        setErrorKey((n) => n + 1);
      }
    } finally {
      busy.current = false;
      setVerifying(false);
    }
  };

  const resend = async () => {
    try {
      await resendOtp({ email });
      setCode("");
      showToast("New code sent.", { variant: "success" });
      return true;
    } catch (error) {
      showErrorToast(getFriendlyErrorMessage(error));
      return false;
    }
  };

  return (
    <View style={{ gap: 18 }}>
      <StepHeading title="Check your email" body="We sent a 6-digit code to:" email={email} />
      <CodeInput value={code} onChange={setCode} onComplete={verify} errorKey={errorKey} disabled={verifying} />
      <Button label="Verify & continue" onPress={() => verify(code)} loading={verifying} fullWidth />
      <ResendCode onResend={resend} disabled={verifying} />
      <Button label="Use a different email" variant="ghost" size="md" onPress={onClose} disabled={verifying} />
    </View>
  );
}
