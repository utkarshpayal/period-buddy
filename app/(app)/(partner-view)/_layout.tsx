import { Tabs, useRouter } from "expo-router";
import React, { useEffect } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../../components/auth-context";
import { useTheme } from "../../../components/theme";
import { TabBarItem } from "../../../components/TabBarItem";
import { PartnerViewStateProvider } from "../../../components/partner-view-state";

// Mirrors app/(app)/(dashboard)/_layout.tsx's floating tab bar 1:1 (same
// sizes, colors) so the partner view reads as the
// same app, not a stripped-down mode — just with tabs relevant to a
// read-only viewer instead of the account owner's own tracking tools.

type PartnerTab = {
  name: string;
  label: string;
  iconFocused: string;
  iconUnfocused: string;
};

// Route names here are deliberately distinct from the owner dashboard's tab
// names (app/(app)/(dashboard)/_layout.tsx uses "home"/"ai-chat"/"community"/
// "profile"). (dashboard) and (partner-view) are both always-mounted, always
// navigable Stack routes — each only guards itself by redirecting the wrong
// role away — so a same-named leaf route in both groups is ambiguous and can
// resolve to the *other* group's screen, which then immediately redirects
// back to this group's home tab. Renaming removes the ambiguity outright
// instead of relying on every push using a fully-qualified group path.
const PARTNER_TABS: PartnerTab[] = [
  { name: "overview", label: "Home", iconFocused: "home", iconUnfocused: "home-outline" },
  { name: "chat", label: "Chat", iconFocused: "chatbubble", iconUnfocused: "chatbubble-outline" },
  { name: "forum", label: "Community", iconFocused: "people", iconUnfocused: "people-outline" },
  { name: "account", label: "Profile", iconFocused: "person", iconUnfocused: "person-outline" },
];

const styles = StyleSheet.create({
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default function PartnerViewLayout() {
  const { token, user } = useAuth();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Auth guard: only signed-in partners belong here. A regular account
  // owner (or a logged-out visitor) gets bounced to the right place.
  useEffect(() => {
    if (!token) {
      router.replace("/(tabs)/login");
    } else if (user?.partnerRole !== "viewer") {
      router.replace("/(app)/(dashboard)/home");
    }
  }, [token, user?.partnerRole, router]);

  return (
    <PartnerViewStateProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false,
          // Soft & airy rounded-top sheet — matches the owner dashboard tab bar
          // exactly (full width, generous top radius, soft upward shadow).
          tabBarStyle: {
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 62 + Math.max(insets.bottom, 12),
            paddingBottom: Math.max(insets.bottom, 12),
            paddingTop: 12,
            backgroundColor: colors.surface,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            // A hairline edges the bar; in dark mode it is all that lifts it off the page.
            borderTopWidth: StyleSheet.hairlineWidth,
            borderColor: colors.border,
            overflow: "visible",
            elevation: 8,
            shadowColor: isDark ? "#000000" : colors.shadow,
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: isDark ? 0.3 : 0.04,
            shadowRadius: 10,
          },
          tabBarItemStyle: { height: 48 },
        }}
      >
        {PARTNER_TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              tabBarButton: (props) => {
                // No href: on web a link's own click reloads the whole page.
                const cleanProps = Object.fromEntries(
                  Object.entries(props).filter(([key, value]) => value !== null && key !== "href")
                );
                return <TouchableOpacity {...cleanProps} activeOpacity={0.9} style={styles.tabButton} />;
              },
              tabBarIcon: ({ focused }) =>
                (
                <TabBarItem
                  focused={focused}
                  iconFocused={tab.iconFocused}
                  iconUnfocused={tab.iconUnfocused}
                  label={tab.label}
                />
              ),
            }}
          />
        ))}
        {/* Still a route (old links), just not a tab: Nura is in the corner (VoiceLauncher). */}
        <Tabs.Screen name="voice" options={{ href: null }} />
      </Tabs>
    </PartnerViewStateProvider>
  );
}
