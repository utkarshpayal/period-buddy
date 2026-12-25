import { useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StatusBar,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppLock } from "../../../components/AppLock";
import { Button } from "../../../components/Button";
import { IdentityCard } from "../../../components/IdentityCard";
import { ListGroup, ListRow } from "../../../components/ListGroup";
import { SectionHeader, TabHeader } from "../../../components/ScreenHeader";
import { LanguageToggle } from "../../../components/LanguageToggle";
import { useAuth } from "../../../components/auth-context";
import { usePartnerViewState } from "../../../components/partner-view-state";
import { ThemeToggle, useTheme } from "../../../components/theme";
import { alert } from "../../../lib/alert";
import { authApi, partnerApi, type AuthUser, getFriendlyErrorMessage } from "../../../lib/api";
import {
  enablePushOnDeviceAsync,
  getCurrentPushTokenQuietlyAsync,
} from "../../../lib/notifications";
import { Icon } from "../../../components/Icon";

export default function PartnerViewAccount() {
  const { colors, isDark, fonts } = useTheme();
  const { user, signOut, updateUser } = useAuth();
  const router = useRouter();
  const { profile, refreshProfile } = usePartnerViewState();
  const { settings: appLock } = useAppLock();
  const rowTint = { iconColor: colors.primary, iconBg: colors.primaryLight };

  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.notificationsEnabled ?? true,
  );
  const [savingPreference, setSavingPreference] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  }, [refreshProfile]);

  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    "Nura partner";
  const displayEmail = user?.email || "Private account";
  const isConnected = profile?.isConnected ?? false;
  const partnerName =
    profile?.partnerId && typeof profile.partnerId === "object"
      ? `${profile.partnerId.firstName ?? ""} ${profile.partnerId.lastName ?? ""}`.trim()
      : "";

  async function handleToggleNotifications(next: boolean) {
    setNotificationsEnabled(next);
    setSavingPreference(true);
    try {
      const updatedUser = await authApi.updateProfile({
        notificationsEnabled: next,
      });
      updateUser(updatedUser);
      if (next) enablePushOnDeviceAsync();
    } catch (error) {
      setNotificationsEnabled(!next);
      alert(
        "Couldn't save preference",
        getFriendlyErrorMessage(error),
      );
    } finally {
      setSavingPreference(false);
    }
  }

  function handleDisconnect() {
    alert(
      "Disconnect from this account?",
      `You'll stop seeing what ${partnerName || "your partner"} shares with you. You can reconnect later with a new invite code.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Disconnect",
          style: "destructive",
          onPress: async () => {
            setIsDisconnecting(true);
            try {
              await partnerApi.disconnect();
              updateUser({ ...(user ?? {}), partnerRole: null } as AuthUser);
              await refreshProfile();
              router.replace("/(app)/(dashboard)/tracker");
            } catch (err) {
              alert(
                "Error",
                getFriendlyErrorMessage(err),
              );
            } finally {
              setIsDisconnecting(false);
            }
          },
        },
      ],
    );
  }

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
    alert("Log out?", "You can sign back in any time.", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: performLogout },
    ]);
  }

  return (
    <>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor={colors.background}
      />
      <SafeAreaView
        className="flex-1"
        style={{ backgroundColor: colors.background }}
      >
        <TabHeader title="Profile" />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 176 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
        >
          <View style={{ marginHorizontal: 24, marginTop: 16, gap: 28 }}>
            <IdentityCard name={displayName} detail={displayEmail} photo={user?.profilePicture}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, borderCurve: "continuous", padding: 12, backgroundColor: isConnected ? colors.successLight : colors.surfaceSoft }}>
                <Icon set="ion" name={isConnected ? "link" : "unlink-outline"} size={18} color={isConnected ? colors.success : colors.mutedText} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: colors.foreground, fontSize: 14, fontWeight: "700", fontFamily: fonts.body }}>
                    {isConnected ? `Linked to ${partnerName || "your partner"}` : "No partner connected"}
                  </Text>
                  <Text style={{ color: colors.mutedText, fontSize: 13, lineHeight: 18, fontFamily: fonts.body }}>
                    {isConnected ? "You can see what they choose to share." : "Ask them for an invite code to connect."}
                  </Text>
                </View>
              </View>
            </IdentityCard>

            <View>
              <SectionHeader title="App" />
              <ListGroup>
                <ListRow
                  {...rowTint}
                  icon="notifications-outline"
                  title="Notifications"
                  description="Alerts when they share an update"
                  right={
                    <Switch
                      {...({ activeThumbColor: "#FFFFFF" } as object)}
                      value={notificationsEnabled}
                      disabled={savingPreference}
                      onValueChange={handleToggleNotifications}
                      trackColor={{ false: colors.border, true: colors.primary }}
                      thumbColor="#FFFFFF"
                      ios_backgroundColor={colors.border}
                      accessibilityLabel="Notifications"
                    />
                  }
                />
                <ListRow {...rowTint} icon="language-outline" title="Language" right={<LanguageToggle full />} />
                <ListRow {...rowTint} icon="contrast-outline" title="Appearance" right={<ThemeToggle />} />
              </ListGroup>
            </View>

            <View>
              <SectionHeader title="Privacy & help" />
              <ListGroup>
                <ListRow {...rowTint} icon="finger-print-outline" title="App lock" value={appLock.enabled ? "On" : "Off"} onPress={() => router.push("/app-lock")} />
                <ListRow {...rowTint} icon="shield-checkmark-outline" title="Data privacy & security" onPress={() => router.push("/privacy")} />
                <ListRow {...rowTint} icon="help-circle-outline" title="Help & support" onPress={() => router.push("/support-tickets")} />
              </ListGroup>
            </View>

            <View style={{ gap: 6 }}>
              <Button label={isLoggingOut ? "Logging out…" : "Log out"} icon="log-out-outline" variant="secondary" onPress={handleLogout} disabled={isLoggingOut} fullWidth />
              {isConnected ? (
                <TouchableOpacity accessibilityRole="button" onPress={handleDisconnect} disabled={isDisconnecting} style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: colors.danger, fontSize: 14, fontWeight: "700", fontFamily: fonts.body }}>
                    {isDisconnecting ? "Disconnecting…" : "Disconnect partner"}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}
