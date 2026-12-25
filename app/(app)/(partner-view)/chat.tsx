import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  StatusBar,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../../components/theme";
import { SkeletonRow } from "../../../components/Skeleton";
import { getFriendlyErrorMessage } from "../../../lib/api";
import { usePartnerViewState } from "../../../components/partner-view-state";
import { SendStatusLabel } from "../../../components/partner-view/SendStatusLabel";
import { usePartnerChat } from "../../../hooks/usePartnerChat";
import { partnerDisplayName } from "../../../lib/partnerChat";
import { useSecureScreen } from "../../../lib/screenPrivacy";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Icon } from "../../../components/Icon";
import { Button } from "../../../components/Button";
import { SendButton } from "../../../components/SendButton";
import { EmptyState } from "../../../components/EmptyState";
import { MemberAvatar } from "../../../components/community/MemberAvatar";
import { translateText } from "../../../lib/i18n";
import { useAppLanguage } from "../../../lib/language";

/** Tapping one fills the message box, to send or change. */
const STARTERS = ["How are you feeling today?", "Can I get you anything?", "Thinking of you"];

export default function PartnerViewChat() {
  useSecureScreen("partner-chat");
  const { colors, isDark, fonts } = useTheme();
  const router = useRouter();
  const { prefill } = useLocalSearchParams<{ prefill?: string }>();
  const { profile, chatMessages, setChatMessages } = usePartnerViewState();
  // The tab bar in ./_layout.tsx floats via tabBarStyle position:"absolute",
  // so it doesn't reserve any layout space of its own — without this, the
  // message input footer below renders right underneath it, out of reach.
  const tabBarHeight = useBottomTabBarHeight();

  const language = useAppLanguage();
  const [typedMessage, setTypedMessage] = useState("");
  const { loading, loadError, loadMessages, sendMessage, retryMessage } = usePartnerChat({
    setMessages: setChatMessages,
  });

  const isConnected = profile?.isConnected ?? false;
  const partnerName = partnerDisplayName(profile);
  // Inverted list: newest first, so it opens at the latest message with no
  // scroll-to-end timers.
  const newestFirst = useMemo(() => [...chatMessages].reverse(), [chatMessages]);

  useEffect(() => {
    if (isConnected) loadMessages();
  }, [isConnected, loadMessages]);

  // Arriving from Home's "Send a check-in" pre-fills a starter message —
  // consumed once via the `prefill` param instead of every re-render.
  useEffect(() => {
    if (prefill) {
      setTypedMessage((prev) => prev || "Thinking of you 💜 how are you feeling?");
      router.setParams({ prefill: undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  function handleSendMessage() {
    if (!typedMessage.trim()) return;
    sendMessage(typedMessage);
    setTypedMessage("");
  }

  return (
    <>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />
      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
        <View className="flex-row items-center gap-3 px-6 pt-4 pb-3">
          <MemberAvatar name={partnerName} size={42} />
          <View className="flex-1 min-w-0">
            <Text
              userText={Boolean(partnerName)}
              className="text-lg font-black"
              numberOfLines={1}
              style={{ color: colors.foreground, fontFamily: fonts.heading }}
            >
              {partnerName ?? "Chat"}
            </Text>
            <Text
              className="text-xs font-semibold"
              style={{ color: colors.mutedText, fontFamily: fonts.body }}
            >
              {isConnected ? "Connected" : "Not connected"}
            </Text>
          </View>
        </View>

        <KeyboardAvoidingView
          behavior="padding"
          style={{ flex: 1 }}
          keyboardVerticalOffset={90}
        >
          {!isConnected ? (
            <View className="flex-1 items-center justify-center px-8">
              <Icon set="ion" name="chatbubble-ellipses-outline" size={22} color={colors.mutedText} style={{ marginBottom: 10 }} />
              <Text
                className="text-center text-xs font-semibold leading-5"
                style={{ color: colors.mutedText, fontFamily: fonts.body }}
              >
                No partner connected yet.
              </Text>
            </View>
          ) : loading && chatMessages.length === 0 ? (
            <View className="px-4 pt-4 gap-5">
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </View>
          ) : (
            <>
              {loadError && chatMessages.length === 0 ? (
                <View className="flex-1 items-center justify-center px-8">
                  <Text
                    className="text-center text-xs font-semibold leading-5"
                    style={{ color: colors.mutedText, fontFamily: fonts.body }}
                  >
                    {getFriendlyErrorMessage(loadError)}
                  </Text>
                  <Button label="Try again" size="sm" onPress={loadMessages} style={{ marginTop: 16 }} />
                </View>
              ) : chatMessages.length === 0 ? (
                <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 24 }}>
                  <EmptyState
                    compact
                    icon="chat-outline"
                    title={`Say hi to ${partnerName ?? "your partner"}`}
                    message="Only the two of you see this chat."
                  />
                  <View style={{ alignItems: "center", gap: 8 }}>
                    {STARTERS.map((line) => (
                      <Button key={line} label={line} variant="secondary" size="sm" onPress={() => setTypedMessage(translateText(line, language))} />
                    ))}
                  </View>
                </View>
              ) : (
                <FlatList
                  inverted
                  data={newestFirst}
                  keyExtractor={(msg, idx) => msg.localId ?? msg._id ?? `${msg.sentAt}_${idx}`}
                  className="flex-1"
                  contentContainerStyle={{ padding: 16, paddingTop: 8 }}
                  keyboardShouldPersistTaps="handled"
                  renderItem={({ item: msg }) => {
                    const mine = msg.sender === "user";
                    return (
                      <View className="mb-2" style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
                        <View
                          className="rounded-2xl px-3.5 py-2"
                          style={{
                            maxWidth: "80%",
                            backgroundColor: mine ? colors.primaryDark : colors.surface,
                            borderWidth: mine ? 0 : 1,
                            borderColor: colors.border,
                            opacity: msg.status === "failed" ? 0.6 : 1,
                          }}
                        >
                          <Text userText
                            className="text-xs font-semibold"
                            style={{
                              color: mine ? "#FFFFFF" : colors.foreground,
                              fontFamily: fonts.body,
                            }}
                          >
                            {msg.text}
                          </Text>
                        </View>
                        <SendStatusLabel status={msg.status} onRetry={() => retryMessage(msg)} />
                      </View>
                    );
                  }}
                />
              )}

              <View
                className="flex-row items-center px-4 pt-3 border-t gap-2"
                style={{
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                  paddingBottom: tabBarHeight + 12,
                }}
              >
                <TextInput
                  value={typedMessage}
                  onChangeText={setTypedMessage}
                  accessibilityLabel="Message"
                  placeholder="Write a message"
                  placeholderTextColor={colors.mutedText}
                  onSubmitEditing={handleSendMessage}
                  className="flex-1 rounded-full px-4 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: colors.input,
                    color: colors.foreground,
                    fontFamily: fonts.body,
                  }}
                />
                <SendButton onPress={handleSendMessage} disabled={!typedMessage.trim()} size={36} accessibilityLabel="Send message" />
              </View>
            </>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}
