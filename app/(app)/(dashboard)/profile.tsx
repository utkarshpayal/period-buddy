import { Ionicons } from "@expo/vector-icons";
import { invalidateQueries } from "../../../lib/queryCache";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../../components/auth-context";
import { useGenZMode } from "../../../components/genz-mode";
import { alert } from "../../../lib/alert";
import { ThemeToggle, useTheme } from "../../../components/theme";
import { getShadow } from "../../../components/ui-tokens";
import { authApi, genzApi, type BadgesSummary, type DashboardSummary } from "../../../lib/api";
import {
  getCurrentPushTokenQuietlyAsync,
} from "../../../lib/notifications";
import { IdentityCard } from "../../../components/IdentityCard";
import { CmsShortcuts } from "../../../components/CmsShortcuts";
import { useAppConfig } from "../../../components/app-config";
import { type ProfileSectionKey, sectionText, shownSections } from "../../../lib/appConfig";
import { useViewer } from "../../../hooks/useViewer";
import { PromoBanners } from "../../../components/PromoBanners";
import { useUserStats } from "../../../hooks/useUserStats";
import { useDataRefresh } from "../../../hooks/useDataRefresh";
import { SectionHeader, TabHeader } from "../../../components/ScreenHeader";
import { ColumnLabel } from "../../../components/ColumnLabel";
import { SupportTicketSheet } from "../../../components/SupportTicketSheet";
import { LanguageToggle } from "../../../components/LanguageToggle";
import { setAppLanguage, useAppLanguage } from "../../../lib/language";
import { Icon } from "../../../components/Icon";
import { Button } from "../../../components/Button";
import * as WebBrowser from "expo-web-browser";
import Constants from "expo-constants";
import { useAppLock } from "../../../components/AppLock";
import { CommunityNameSheet } from "../../../components/community/CommunityNameSheet";
import { PressableScale } from "../../../components/PressableScale";
import { useCommunityIdentity } from "../../../hooks/useCommunityIdentity";
import { useSubscriptionAccess } from "../../../hooks/useSubscriptionAccess";
import { formatShortDate } from "../../../lib/format";

export default function Profile() {
  const { colors, isDark, fonts } = useTheme();
  const { signOut, user, updateUser } = useAuth();
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { streakCount } = useUserStats();
  const { summary: subscription, subscriptionEnabled } = useSubscriptionAccess();
  const premium = subscription?.premium?.active ? subscription.premium : null;
  const { config: appConfig } = useAppConfig();
  const viewer = useViewer();
  const sections = shownSections(appConfig, "profile", viewer);
  const { enabled: genZModeEnabled, setEnabled: setGenZModeEnabled } = useGenZMode();
  const router = useRouter();
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Nura user";
  const displayEmail = user?.email || "Private account";

  const [badges, setBadges] = useState<BadgesSummary | null>(null);
  const [nameSheetVisible, setNameSheetVisible] = useState(false);
  const { firstName: communityName, anonymousMode } = useCommunityIdentity();
  const { settings: appLock } = useAppLock();
  const [supportModalVisible, setSupportModalVisible] = useState(false);
  // Same sheet, opened on "App feedback" by Send feedback.
  const [supportCategory, setSupportCategory] = useState<"feedback" | null>(null);
  const openSupport = (category: "feedback" | null) => {
    setSupportCategory(category);
    setSupportModalVisible(true);
  };
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  React.useEffect(() => {
    let isMounted = true;
    authApi.getProfile()
      .then((latestUser) => {
        if (isMounted) {
          updateUser(latestUser);
        }
      })
      .catch((err) => {
        console.warn("Profile refresh skipped or failed:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [updateUser]);

  // Profile is a tab: pick up profile edits made on other screens (edit
  // profile, check-in call phone number, scheme eligibility details).
  // Skipped while focused: this screen's own toggles already apply the
  // server's response, and a late refetch could flip a switch mid-toggle.
  useDataRefresh(["profile"], async ({ whileFocused }) => {
    if (whileFocused) return;
    try {
      updateUser(await authApi.getProfile());
    } catch {
      // keep what's shown
    }
  });

  // "Days Tracked" should reflect real cycle logs from the backend, not the
  // device-local AppState mock (which only tracks notes typed into this
  // session's local storage and resets on reinstall/new device).
  const loadDashboard = React.useCallback(async () => {
    // Badges are a count on a card: without them it just shows a dash.
    genzApi.getBadges().then(setBadges).catch(() => {});
    try {
      const summary = await authApi.getDashboard();
      setDashboard(summary);
    } catch (err) {
      console.warn("Dashboard summary refresh skipped or failed:", err);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // A tab stays mounted: catch up on logs saved elsewhere (tracker, Home).
  useDataRefresh(["dashboard", "cycle"], loadDashboard);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    invalidateQueries("auth:dashboard");
    try {
      await loadDashboard();
    } finally {
      setRefreshing(false);
    }
  }, [loadDashboard]);

  async function performLogout() {
    if (isLoggingOut) return;

    try {
      setIsLoggingOut(true);
      await authApi.logoutAlias(await getCurrentPushTokenQuietlyAsync());
    } catch (networkError) {
      console.warn("Server verification skipped during exit:", networkError);
    } finally {
      await signOut();
      router.replace("/login");
      setIsLoggingOut(false);
    }
  }

  function handleLogout() {
    alert(
      "Log out?",
      "You can sign back in any time. Your saved care history stays with your account.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log out",
          style: "destructive",
          onPress: performLogout,
        },
      ],
    );
  }

  type RowIcon = React.ComponentProps<typeof Ionicons>["name"];
  type Row = {
    icon: RowIcon;
    label: string;
    onPress?: () => void;
    detail?: string;
    /** The current setting, before the chevron. */
    value?: string;
    /** `value` is the person's own name: never translated. */
    isName?: boolean;
  };
  const healthRows: Row[] = [
    {
      icon: "options-outline",
      label: "Cycle & pregnancy settings",
      onPress: () => router.navigate({ pathname: "/(app)/(dashboard)/tracker", params: { settings: "1", openedAt: String(Date.now()) } }),
    },
    { icon: "cloud-upload-outline", label: "Import from Clue or Flo", onPress: () => router.push("/import-data") },
  ];
  // The current setting shows on the row, so there's no need to open it to check.
  const privacyRows: Row[] = [
    {
      icon: "people-outline",
      label: "Name in Community",
      value: anonymousMode || !communityName ? "Anonymous" : communityName,
      isName: !anonymousMode && Boolean(communityName),
      onPress: () => setNameSheetVisible(true),
    },
    { icon: "finger-print-outline", label: "App lock", value: appLock.enabled ? "On" : "Off", onPress: () => router.push("/app-lock") },
    { icon: "shield-checkmark-outline", label: "Data privacy & security", onPress: () => router.push("/privacy") },
  ];
  const helpRows: Row[] = [
    { icon: "help-circle-outline", label: "Help & support", onPress: () => openSupport(null) },
    { icon: "star-outline", label: "Send feedback", onPress: () => openSupport("feedback") },
  ];

  const language = useAppLanguage();
  const sectionLabel = (text: string) => <SectionHeader title={text} style={{ marginHorizontal: 24, marginTop: 24 }} />;
  // No overflow clipping: the rows have no fill of their own, and clipping would cut the card's shadow.
  const card = { marginHorizontal: 24, backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous" as const, paddingVertical: 4, ...getShadow(colors, isDark) };
  const divider = <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 16 + 36 + 14 }} />;
  const menuRow = (row: Row, last: boolean, right?: React.ReactNode) => (
    <View key={row.label}>
      <TouchableOpacity activeOpacity={0.6} onPress={row.onPress} disabled={!row.onPress} accessibilityRole={row.onPress ? "button" : undefined} className="flex-row items-center" style={{ paddingHorizontal: 16, paddingVertical: 12, minHeight: 60 }}>
        <View className="items-center justify-center" style={{ width: 36, height: 36, borderRadius: 12, borderCurve: "continuous", backgroundColor: colors.primaryLight, marginRight: 14 }}>
          <Icon set="ion" name={row.icon} size={18} color={colors.primary} />
        </View>
        <View className="flex-1" style={{ marginRight: 8 }}>
          <Text numberOfLines={2} style={{ color: colors.foreground, fontSize: 15, fontWeight: "600", fontFamily: fonts.body }}>
            {row.label}
          </Text>
          {row.detail ? (
            <Text numberOfLines={2} style={{ color: colors.mutedText, fontSize: 13, fontFamily: fonts.body, marginTop: 1 }}>
              {row.detail}
            </Text>
          ) : null}
        </View>
        {row.value ? (
          <Text userText={row.isName} numberOfLines={1} style={{ maxWidth: "38%", marginRight: 6, color: colors.mutedText, fontSize: 14, fontWeight: "600", fontFamily: fonts.body }}>
            {row.value}
          </Text>
        ) : null}
        {right ?? <Icon set="feather" name="chevron-right" size={18} color={colors.mutedText} />}
      </TouchableOpacity>
      {!last ? divider : null}
    </View>
  );

  // Blocks below the header, in the order the App CMS sets and with the
  // ones hidden, targeted elsewhere or out of their dates left out
  // (lib/appConfig.ts `screenSections.profile`). Headings can be renamed there.
  const blocks: Record<ProfileSectionKey, React.ReactNode> = {
    // Who you are and how far you've come, on the same light card as the rows below.
    identity: (
      <View style={{ marginHorizontal: 24, marginTop: 16 }}>
        <IdentityCard
          name={displayName}
          detail={displayEmail}
          photo={user?.profilePicture}
          right={
          <PressableScale
            onPress={() => router.push("/edit-profile")}
            hitSlop={5}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSoft }}
          >
            <Icon set="ion" name="create-outline" size={18} color={colors.foreground} />
          </PressableScale>
          }
        >
        {/* The CMS can hide the numbers (its "stats" block). */}
        {sections.some((s) => s.key === "stats") ? (
          <View className="flex-row" style={{ gap: 8 }}>
            {[
              { label: "Days tracked", value: dashboard ? dashboard.trackedDays ?? 0 : null, route: "/graphs-reports" as const, bg: colors.primaryLight, fg: colors.primaryDark },
              { label: "Day streak", value: streakCount, route: "/badges" as const, bg: colors.coralLight, fg: colors.coralText },
              { label: "Badges", value: badges?.earnedCount ?? null, route: "/badges" as const, bg: colors.secondaryLight, fg: colors.info },
            ].map((m) => (
              <PressableScale
                key={m.label}
                onPress={() => router.push(m.route)}
                accessibilityRole="button"
                accessibilityLabel={`${m.label}: ${m.value ?? 0}`}
                style={{ flex: 1, alignItems: "center", paddingVertical: 12, paddingHorizontal: 4, borderRadius: 16, borderCurve: "continuous", backgroundColor: m.bg }}
              >
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.3} style={{ color: m.fg, fontSize: 21, fontWeight: "800", letterSpacing: -0.5, fontVariant: ["tabular-nums"], fontFamily: fonts.heading }}>
                  {m.value === null ? "–" : m.value.toLocaleString("en-US")}
                </Text>
                <ColumnLabel style={{ color: colors.foreground, fontSize: 13, fontWeight: "600", fontFamily: fonts.body, marginTop: 2 }}>{m.label}</ColumnLabel>
              </PressableScale>
            ))}
          </View>
        ) : null}
        </IdentityCard>
      </View>
    ),
    // Optional details that used to be onboarding steps.
    completeProfile:
      !user?.profilePicture || !user?.phone ? (
      <TouchableOpacity
        accessibilityRole="button"
        activeOpacity={0.85}
        onPress={() => router.push("/edit-profile")}
        className="flex-row items-center"
        style={{ marginHorizontal: 24, marginTop: 14, padding: 14, gap: 12, borderRadius: 20, borderCurve: "continuous", backgroundColor: colors.primaryLight }}
      >
        <View className="items-center justify-center rounded-xl" style={{ width: 38, height: 38, backgroundColor: colors.surface }}>
          <Icon set="ion" name={!user?.profilePicture ? "camera-outline" : "call-outline"} size={18} color={colors.primary} />
        </View>
        <View className="flex-1">
          <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: "800", fontFamily: fonts.body }}>Complete your profile</Text>
          <Text style={{ color: colors.mutedText, fontSize: 13, marginTop: 2, fontFamily: fonts.body }}>
            {!user?.profilePicture && !user?.phone
              ? "Add a photo and phone number. Both optional."
              : !user?.profilePicture
                ? "Add a photo so your circles recognise you."
                : "Add a phone number for check-in calls."}
          </Text>
        </View>
        <Icon set="feather" name="chevron-right" size={18} color={colors.mutedText} />
      </TouchableOpacity>
      ) : null,
    // Drawn inside the identity card.
    stats: null,
    account: (
      <>
        {/* Plan status first: what you have and until when (Premium is
            prepaid, so the end date matters). Hidden while subscriptions are off. */}
        {subscriptionEnabled ? (
          <View style={{ ...card, marginTop: 24 }}>
            {menuRow(
              {
                icon: "star",
                label: premium ? "Nura Premium" : "Free plan",
                detail: premium
                  ? premium.until
                    ? `Until ${formatShortDate(premium.until)} · doesn't renew by itself`
                    : "Active"
                  : "See what Premium adds",
                onPress: () => router.push("/subscription"),
              },
              true,
            )}
          </View>
        ) : null}
        {sectionLabel(sectionText(sections, "account", "Your health"))}
        <View style={card}>{healthRows.map((row, i) => menuRow(row, i === healthRows.length - 1))}</View>
      </>
    ),
    preferences: (
      <>
        {sectionLabel(sectionText(sections, "preferences", "App"))}
        <View style={card}>
          {menuRow(
            {
              icon: "grid-outline",
              label: "Customize Home",
              onPress: () => router.push("/customize-home"),
            },
            false,
          )}
          {menuRow(
            {
              icon: "notifications-outline",
              label: "Notifications",
              value: user?.notificationsEnabled === false ? "Off" : "On",
              onPress: () => router.push("/notification-settings"),
            },
            false,
          )}
          {menuRow(
            {
              icon: "language-outline",
              label: "Language",
              onPress: () => setAppLanguage(language === "en" ? "hi" : "en"),
            },
            false,
            <LanguageToggle full />,
          )}
          {menuRow({ icon: "contrast-outline", label: "Appearance" }, false, <ThemeToggle />)}
          {menuRow(
            { icon: "chatbubble-ellipses-outline", label: "Gen Z mode", detail: "Fun slang labels" },
            true,
            <Switch
              {...({ activeThumbColor: "#FFFFFF" } as object)}
              value={genZModeEnabled}
              onValueChange={setGenZModeEnabled}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Gen Z mode"
            />,
          )}
        </View>
      </>
    ),
    privacyHelp: (
      <>
        {sectionLabel(sectionText(sections, "privacyHelp", "Privacy & help"))}
        <View style={card}>{privacyRows.map((row, i) => menuRow(row, i === privacyRows.length - 1))}</View>
        <View style={{ ...card, marginTop: 14 }}>{helpRows.map((row, i) => menuRow(row, i === helpRows.length - 1))}</View>
      </>
    ),
    // App CMS: banners and features/links an admin placed on Profile.
    // Both render nothing by default.
    promo: <PromoBanners placement="profile" style={{ marginTop: 24 }} />,
    shortcuts: <CmsShortcuts placement="profile" style={{ marginTop: 24 }} />,
    logout: (
      <View style={{ alignItems: "center", marginTop: 26, paddingHorizontal: 24, gap: 10 }}>
        <Button
          label={isLoggingOut ? "Logging out…" : "Log out"}
          icon="log-out-outline"
          variant="secondary"
          onPress={handleLogout}
          disabled={isLoggingOut}
          fullWidth
        />
        <TouchableOpacity
          accessibilityRole="link"
          hitSlop={{ top: 12, bottom: 12 }}
          onPress={() => void WebBrowser.openBrowserAsync("https://thenura.care/privacy")}
          style={{ marginTop: 8 }}
        >
          <Text style={{ color: colors.mutedText, fontSize: 13, fontWeight: "600", fontFamily: fonts.body }}>Terms & privacy policy</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 12, bottom: 12 }} onPress={() => router.push("/privacy?delete=1")} style={{ marginTop: 8 }}>
          <Text style={{ color: colors.mutedText, fontSize: 13, fontWeight: "600", fontFamily: fonts.body }}>Delete account</Text>
        </TouchableOpacity>
        {Constants.expoConfig?.version ? (
          <Text style={{ color: colors.mutedText, fontSize: 13, fontFamily: fonts.body }}>{`Version ${Constants.expoConfig.version}`}</Text>
        ) : null}
      </View>
    ),
  };

  return (
    <>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />

      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 176 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        >
          {/* Header */}
          <TabHeader title="Profile" />

          {sections.map((s) => (
            <React.Fragment key={s.key}>{blocks[s.key]}</React.Fragment>
          ))}
        </ScrollView>
      </SafeAreaView>

      <CommunityNameSheet visible={nameSheetVisible} onClose={() => setNameSheetVisible(false)} />

      {/* Help & support: raises a ticket (components/SupportTicketSheet.tsx) */}
      <SupportTicketSheet
        visible={supportModalVisible}
        initialCategory={supportCategory}
        onClose={() => setSupportModalVisible(false)}
        onOpenTickets={() => router.push("/support-tickets")}
      />

    </>
  );
}
