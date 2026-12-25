import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StatusBar,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { alert } from "../../lib/alert";
import { ScreenHeader, SectionHeader } from "../../components/ScreenHeader";
import { SkeletonBlock, SkeletonCard } from "../../components/Skeleton";
import { useTheme } from "../../components/theme";
import { getShadow } from "../../components/ui-tokens";
import { useSubscriptionAccess } from "../../hooks/useSubscriptionAccess";
import { useDataRefresh } from "../../hooks/useDataRefresh";
import { PaywallModal } from "../../components/subscription/PaywallModal";
import {
  getFriendlyErrorMessage,
  isFeatureLockedError,
  isNetworkError,
  partnerApi,
  type PartnerPermissions,
  type PartnerProfile,
} from "../../lib/api";
import { shareWithAppLink } from "../../lib/share";
import { useRealtimeSocket, type RealtimeMessage } from "../../hooks/useRealtimeSocket";
import { usePartnerChat } from "../../hooks/usePartnerChat";
import { partnerDisplayName, type LocalPartnerMessage } from "../../lib/partnerChat";
import { useSecureScreen } from "../../lib/screenPrivacy";
import { LoadingErrorState } from "../../components/LoadingErrorState";
import { SendStatusLabel } from "../../components/partner-view/SendStatusLabel";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Icon } from "../../components/Icon";
import { Button } from "../../components/Button";
import { SendButton } from "../../components/SendButton";
import { EmptyState } from "../../components/EmptyState";
import { IdentityCard } from "../../components/IdentityCard";
import { ListGroup, ListRow } from "../../components/ListGroup";
import { SegmentedControl } from "../../components/SegmentedControl";

const DEFAULT_PERMS: PartnerPermissions = {
  shareCyclePhase: true,
  shareSymptoms: false,
  shareIntimacyLog: false,
  shareAlerts: true,
  shareReports: false,
};

export default function Partner() {
  useSecureScreen("partner");
  const { colors, isDark, fonts } = useTheme();
  const router = useRouter();
  const chatScrollRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();

  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [pickedTab, setActiveTab] = useState<"info" | "chat">("info");
  // The partner can disconnect while the chat is open.
  const activeTab = profile?.isConnected ? pickedTab : "info";

  // Invite
  const [generatingCode, setGeneratingCode] = useState(false);
  const [paywallVisible, setPaywallVisible] = useState(false);
  const { hasAccess, refresh: refreshSubscriptionAccess } = useSubscriptionAccess();
  const [inviteCode, setInviteCode] = useState("");

  // Permissions (local mirrors, saved on toggle). Writes go out one at a
  // time, newest state last, so a slow earlier request can never land after
  // a later one and re-enable sharing the user just turned off.
  const [perms, setPerms] = useState(DEFAULT_PERMS);
  const permsRef = useRef(DEFAULT_PERMS); // what the switches show
  const savedPermsRef = useRef(DEFAULT_PERMS); // what the server last confirmed
  const permSeqRef = useRef(0);
  const permWritesInFlightRef = useRef(0);
  const permChainRef = useRef<Promise<void>>(Promise.resolve());

  // Chat
  const [chatMessages, setChatMessages] = useState<LocalPartnerMessage[]>([]);
  const [typedMessage, setTypedMessage] = useState("");
  const {
    loadMessages,
    sendMessage,
    retryMessage,
    receiveMessage,
  } = usePartnerChat({ setMessages: setChatMessages, onLocked: () => setPaywallVisible(true) });

  const load = useCallback(async () => {
    try {
      const p = await partnerApi.getProfile();
      setProfile(p);
      setLoadError(null);
      if (p.permissions) {
        const serverPerms = { ...DEFAULT_PERMS, ...p.permissions };
        savedPermsRef.current = serverPerms;
        // Don't overwrite switches whose save is still on its way.
        if (permWritesInFlightRef.current === 0) {
          permsRef.current = serverPerms;
          setPerms(serverPerms);
        }
      }
      if (p.inviteCode) setInviteCode(p.inviteCode);
    } catch (err) {
      // Shown only while there's no profile yet; a failed background refresh
      // keeps what's on screen.
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // `load` already fails silently and never shows a loader after mount.
  // Skipped while focused: this screen's own writes (permissions, invite
  // code) already update it, and a late refetch could undo a toggle mid-tap.
  useDataRefresh(["partner"], ({ whileFocused }) => (whileFocused ? undefined : load()));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([load(), activeTab === "chat" ? loadMessages() : Promise.resolve()]);
    } finally {
      setRefreshing(false);
    }
  }, [load, loadMessages, activeTab]);

  useEffect(() => {
    if (activeTab === "chat") loadMessages();
  }, [activeTab, loadMessages]);

  // Realtime chat sync — only join the partner room while the chat tab is
  // actually open and the pairing is connected.
  const partnerChatRoom =
    activeTab === "chat" && profile?._id && profile.isConnected ? `partner_${profile._id}` : null;

  useRealtimeSocket({
    enabled: Boolean(partnerChatRoom),
    onMessage: useCallback(
      (data: RealtimeMessage) => {
        if (!partnerChatRoom) return;
        if (data.type === "message" && data.room === partnerChatRoom && data.message) {
          receiveMessage(data.message);
        }
      },
      // Deliberately narrow: only re-bind on room identity changes, not every
      // `profile` mutation (e.g. incoming messages).
      [partnerChatRoom, receiveMessage],
    ),
    // Back after a drop: fetch what arrived while the socket was down.
    onConnectionChange: useCallback(
      (open: boolean) => {
        if (open) loadMessages();
      },
      [loadMessages],
    ),
    rooms: partnerChatRoom ? [partnerChatRoom] : [],
  });

  // While connected, also listen (on any tab) for the partner ending the
  // connection from their side, so this screen drops back to the invite
  // state instead of showing a stale "connected" pairing. The event arrives
  // on the personal user_<id> room every socket auto-joins; the partner room
  // here is just what keeps the shared socket open.
  const partnerStatusRoom = profile?._id && profile.isConnected ? `partner_${profile._id}` : null;
  useRealtimeSocket({
    enabled: Boolean(partnerStatusRoom),
    onMessage: useCallback(
      (data: RealtimeMessage) => {
        if (data.type === "partner_disconnected") load();
      },
      [load],
    ),
    rooms: partnerStatusRoom ? [partnerStatusRoom] : [],
  });


  const generateCode = async () => {
    setGeneratingCode(true);
    try {
      const result = await partnerApi.generateInviteCode();
      setInviteCode(result.inviteCode);
      setProfile((p) => p ? { ...p, inviteCode: result.inviteCode } : p);
    } catch (err) {
      if (isFeatureLockedError(err)) {
        setPaywallVisible(true);
      } else {
        alert("Couldn't generate a code", getFriendlyErrorMessage(err));
      }
    } finally {
      setGeneratingCode(false);
    }
  };

  const handleGenerateCode = () => {
    if (!hasAccess("partner_connect")) {
      setPaywallVisible(true);
      return;
    }
    generateCode();
  };

  const handleNativeShare = async () => {
    if (!inviteCode) return;
    await shareWithAppLink(
      `Join me on Nura, so you know how to support me through my cycle. My invite code: ${inviteCode}`,
      `partner-connect?code=${inviteCode}`,
    );
  };


  const updatePerm = (key: keyof PartnerPermissions, value: boolean) => {
    const next = { ...permsRef.current, [key]: value };
    permsRef.current = next;
    setPerms(next);
    const seq = ++permSeqRef.current;
    permWritesInFlightRef.current += 1;
    permChainRef.current = permChainRef.current.then(async () => {
      try {
        // A newer toggle is queued behind this one and sends the full latest
        // state, this change included.
        if (seq !== permSeqRef.current) return;
        const sent = permsRef.current;
        await partnerApi.updatePermissions(sent);
        savedPermsRef.current = sent;
      } catch (err) {
        // Only the newest write rolls back; an older failure is superseded.
        if (seq === permSeqRef.current) {
          permsRef.current = savedPermsRef.current;
          setPerms(savedPermsRef.current);
          alert("Couldn't update sharing", getFriendlyErrorMessage(err));
        }
      } finally {
        permWritesInFlightRef.current -= 1;
      }
    });
  };

  const handleDisconnect = () => {
    alert(
      "Disconnect partner?",
      `This removes ${partnerName}'s access to everything you share. They'll need a new invite code to reconnect.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Disconnect",
          style: "destructive",
          onPress: async () => {
            try {
              await partnerApi.disconnect();
              setProfile((p) =>
                p ? { ...p, isConnected: false, partnerId: undefined, connectionStatus: "disconnected" } : p,
              );
              setInviteCode("");
              setChatMessages([]);
              setActiveTab("info");
            } catch (err) {
              alert("Couldn't disconnect", getFriendlyErrorMessage(err));
            }
          },
        },
      ],
    );
  };

  const handleSendMessage = () => {
    if (!typedMessage.trim()) return;
    sendMessage(typedMessage);
    setTypedMessage("");
  };

  const isConnected = profile?.isConnected ?? false;
  const partnerName = partnerDisplayName(profile) ?? "Your partner";

  return (
    <>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />

      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
        <KeyboardAvoidingView
          behavior="padding"
          style={{ flex: 1 }}
          keyboardVerticalOffset={8}
        >
        <ScreenHeader
          title="Partner Sync"
          onBack={() => router.back()}
        />

        {/* Chat needs a partner, so there's nothing to switch between until then. */}
        {isConnected ? (
          <View style={{ marginHorizontal: 24, marginTop: 8 }}>
            <SegmentedControl
              segments={[
                { key: "info", label: "Sharing" },
                { key: "chat", label: "Chat" },
              ]}
              value={activeTab}
              onChange={setActiveTab}
            />
          </View>
        ) : null}

        <ScrollView
          ref={chatScrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom:
              activeTab === "chat"
                ? Math.max(124, insets.bottom + 104)
                : Math.max(120, insets.bottom + 90),
          }}
          className="flex-1"
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          // The thread grows at the bottom: keep the newest message in view.
          onContentSizeChange={() => {
            if (activeTab === "chat") chatScrollRef.current?.scrollToEnd({ animated: false });
          }}
          refreshControl={
            // Not on the chat tab — a pull there would fight the auto-scroll.
            activeTab === "chat" ? undefined : (
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            )
          }
        >
          <View className="mx-6 mt-6">
            {/* Until the first profile fetch resolves, don't render the
                (default "not connected") tab content — it would flash the
                invite flow at an already-connected user. */}
            {!profile ? (
              <LoadingErrorState
                loading={loading}
                error={loadError ? getFriendlyErrorMessage(loadError) : null}
                offline={isNetworkError(loadError)}
                onRetry={() => {
                  setLoading(true);
                  load();
                }}
                skeleton={
                  <View className="gap-4">
                    <SkeletonBlock width="100%" height={72} radius={16} />
                    <SkeletonCard />
                    <SkeletonCard />
                  </View>
                }
              >
                {null}
              </LoadingErrorState>
            ) : (
            <>
            {activeTab === "info" && (
              <View style={{ gap: 28 }}>
                {isConnected ? (
                  <IdentityCard name={partnerName} detail="Connected. Sees only what you switch on below." detailIsUserText={false} />
                ) : (
                  <View style={{ backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous", padding: 20, gap: 18, ...getShadow(colors, isDark) }}>
                    <View style={{ width: 56, height: 56, borderRadius: 18, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryLight }}>
                      <Icon set="ion" name="heart-outline" size={26} color={colors.primaryDark} />
                    </View>
                    <View>
                      <Text accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28, fontWeight: "800", letterSpacing: -0.5, color: colors.foreground, fontFamily: fonts.heading }}>
                        {inviteCode ? "Send them your code" : "Let someone close support you"}
                      </Text>
                      <Text style={{ marginTop: 6, fontSize: 14.5, lineHeight: 21, color: colors.mutedText, fontFamily: fonts.body }}>
                        {inviteCode
                          ? "They enter it after signing up. You'll be connected right away."
                          : "They see where you are in your cycle and how to help. You choose what's shared."}
                      </Text>
                    </View>
                    {inviteCode ? (
                      <>
                        <View style={{ borderRadius: 18, borderCurve: "continuous", paddingVertical: 16, alignItems: "center", backgroundColor: colors.primaryLight }}>
                          <Text userText selectable adjustsFontSizeToFit numberOfLines={1} style={{ fontSize: 26, fontWeight: "800", letterSpacing: 3, color: colors.primaryDark, fontFamily: fonts.mono }}>
                            {inviteCode}
                          </Text>
                        </View>
                        <View style={{ gap: 4 }}>
                          <Button label="Share invite" icon="share-outline" onPress={handleNativeShare} fullWidth />
                          <Button label="Get a new code" variant="ghost" size="md" onPress={handleGenerateCode} loading={generatingCode} fullWidth />
                        </View>
                      </>
                    ) : (
                      <Button label="Create invite code" onPress={handleGenerateCode} loading={generatingCode} fullWidth />
                    )}
                  </View>
                )}

                <View>
                  <SectionHeader title={isConnected ? "What you share" : "What they'll see"} subtitle="Change this any time." />
                  <ListGroup>
                    {[
                      { key: "shareCyclePhase" as const, icon: "sync-outline" as const, title: "Cycle phase", desc: "Your phase and days to next period" },
                      { key: "shareSymptoms" as const, icon: "pulse-outline" as const, title: "Symptoms", desc: "Mood, energy and flow" },
                      { key: "shareAlerts" as const, icon: "notifications-outline" as const, title: "Period heads-up", desc: "A gentle note before your period" },
                      { key: "shareReports" as const, icon: "document-text-outline" as const, title: "Health reports", desc: "Care tips can use your uploaded reports" },
                      { key: "shareIntimacyLog" as const, icon: "lock-closed-outline" as const, title: "Intimacy notes", desc: "Very personal, so off unless you want it" },
                    ].map((item) => (
                      <ListRow
                        key={item.key}
                        icon={item.icon}
                        iconColor={perms[item.key] ? colors.primaryDark : colors.mutedText}
                        iconBg={perms[item.key] ? colors.primaryLight : colors.surfaceSoft}
                        title={item.title}
                        description={item.desc}
                        right={
                          <Switch
                            {...({ activeThumbColor: "#FFFFFF" } as object)}
                            value={perms[item.key]}
                            onValueChange={(v) => updatePerm(item.key, v)}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#FFFFFF"
                            ios_backgroundColor={colors.border}
                            accessibilityLabel={item.title}
                          />
                        }
                      />
                    ))}
                  </ListGroup>
                </View>

                {isConnected ? (
                  <TouchableOpacity accessibilityRole="button" onPress={handleDisconnect} style={{ minHeight: 48, marginTop: -8, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ color: colors.danger, fontSize: 14, fontWeight: "700", fontFamily: fonts.body }}>Disconnect partner</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}

            {/* ── CHAT ── */}
            {activeTab === "chat" && (
              <View className="gap-4 pb-28">
                {chatMessages.length === 0 ? (
                  <EmptyState compact icon="chat-outline" title="No messages yet" message={`Say hi to ${partnerName}. Only the two of you see this chat.`} />
                ) : (
                  chatMessages.map((msg, i) => {
                    const isPartner = msg.sender === "partner";
                    return (
                      <View key={msg.localId ?? msg._id ?? i} className={isPartner ? "self-start max-w-[80%]" : "self-end items-end max-w-[80%]"}>
                        <View
                          className={`p-4 rounded-2xl ${isPartner ? "rounded-tl-none border" : "rounded-tr-none"}`}
                          style={{
                            backgroundColor: isPartner ? colors.surface : colors.primaryDark,
                            borderColor: isPartner ? colors.border : undefined,
                            opacity: msg.status === "failed" ? 0.6 : 1,
                          }}
                        >
                          <Text userText
                                                        style={{ fontSize: 14.5, lineHeight: 21, color: isPartner ? colors.foreground : "#FFFFFF", fontFamily: fonts.body }}
                          >
                            {msg.text}
                          </Text>
                        </View>
                        <SendStatusLabel status={msg.status} onRetry={() => retryMessage(msg)} />
                      </View>
                    );
                  })
                )}
              </View>
            )}
            </>
            )}
          </View>
        </ScrollView>

        {/* Chat input footer */}
        {activeTab === "chat" && isConnected && (
          <View
            className="absolute bottom-0 left-0 right-0 px-4 py-3.5 border-t flex-row items-center gap-3"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: Math.max(14, insets.bottom + 8),
            }}
          >
            <TextInput
              accessibilityLabel="Private message to your partner"
              placeholder="Write a message"
              placeholderTextColor={colors.mutedText}
              value={typedMessage}
              onChangeText={setTypedMessage}
              className="flex-1 px-4 py-3 rounded-xl text-sm"
              style={{ backgroundColor: colors.input, color: colors.foreground, fontFamily: fonts.body }}
              onSubmitEditing={handleSendMessage}
              submitBehavior="submit"
              returnKeyType="send"
            />
            <SendButton onPress={handleSendMessage} disabled={!typedMessage.trim()} size={40} accessibilityLabel="Send message" />
          </View>
        )}
        </KeyboardAvoidingView>
      </SafeAreaView>

      <PaywallModal
        visible={paywallVisible}
        onClose={() => setPaywallVisible(false)}
        featureKey="partner_connect"
        onUnlocked={() => {
          refreshSubscriptionAccess();
          generateCode();
        }}
      />
    </>
  );
}
