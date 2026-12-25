import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, StatusBar, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../components/auth-context";
import { EmptyState } from "../../components/EmptyState";
import { LoadingErrorState } from "../../components/LoadingErrorState";
import { HeaderIconButton, ScreenHeader, SectionHeader } from "../../components/ScreenHeader";
import { SkeletonCard } from "../../components/Skeleton";
import { useTheme } from "../../components/theme";
import { getHeroGradient, getShadow } from "../../components/ui-tokens";
import { useAsyncLoad } from "../../hooks/useAsyncLoad";
import { ApiError, genzApi, type CycleSyncCategory, type CycleSyncTip } from "../../lib/api";
import { shareViewAsImage } from "../../lib/genz";
import { useSecureScreen } from "../../lib/screenPrivacy";
import { Icon } from "../../components/Icon";
import { Button } from "../../components/Button";

/**
 * Your Era: today's cycle phase as a Gen Z "era", kept to two things: the
 * shareable card, and one tip of each kind to try (the rest behind "More
 * ideas"). Admins edit the tips in the App CMS. GET /api/genz/era. Ticks live
 * on the device and reset each day.
 */

const CATEGORIES: CycleSyncCategory[] = ["move", "fuel", "selfCare", "vibe"];

/** Fallback emoji for a tip that has none. */
const CATEGORY_EMOJI: Record<CycleSyncCategory, string> = { move: "🏃‍♀️", fuel: "🥗", selfCare: "🛁", vibe: "🎧" };

const WHITE = "#FFFFFF";
const SIDE = 24;

// Per account, as sign-out doesn't clear it.
const triedKey = (userId: string) => `nura.era.tried.v1:${userId}`;

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Stable per-tip key: CMS tips have an id, built-in defaults only a title. */
const tipKey = (category: CycleSyncCategory, t: CycleSyncTip) => t.id ?? `${category}:${t.title}`;

/**
 * Tips ticked off as "tried" today, kept on the device and cleared the next
 * day. A storage failure just means ticks don't survive a restart.
 */
function useTriedToday(userId: string | undefined) {
  const [tried, setTried] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!userId) return;
    AsyncStorage.getItem(triedKey(userId))
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as { date?: string; keys?: string[] }) : null;
        // Merge, so a tick made before storage answered isn't lost.
        if (saved?.date === todayKey() && Array.isArray(saved.keys)) {
          setTried((current) => new Set([...saved.keys!, ...current]));
        }
      })
      .catch(() => undefined);
  }, [userId]);

  const toggle = useCallback((key: string) => {
    setTried((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      if (userId) AsyncStorage.setItem(triedKey(userId), JSON.stringify({ date: todayKey(), keys: [...next] })).catch(() => undefined);
      return next;
    });
  }, [userId]);

  return { tried, toggle };
}

type FlatTip = { key: string; category: CycleSyncCategory; tip: CycleSyncTip };

const flattenTips = (tips: Record<CycleSyncCategory, CycleSyncTip[]>): FlatTip[] =>
  CATEGORIES.flatMap((category) => (tips[category] ?? []).map((tip) => ({ key: tipKey(category, tip), category, tip })));

export default function EraScreen() {
  useSecureScreen("era");
  const router = useRouter();
  const { colors, isDark, fonts } = useTheme();
  const shareRef = useRef<View>(null);
  const [showAll, setShowAll] = useState(false);

  // A 404 means no cycle settings yet: show set-up instead of an error.
  const { data: result, loading, refreshing, error, offline, reload } = useAsyncLoad(
    () =>
      genzApi.getEra().catch((err) => {
        if (err instanceof ApiError && err.kind === "notFound") return null;
        throw err;
      }),
    [],
    { refreshOn: ["cycle"], cacheKey: "genz:era" },
  );
  const data = result ?? null;
  const needsSetup = !loading && !error && result === null;
  const { user } = useAuth();
  const { tried, toggle } = useTriedToday(user?._id);
  const allTips = data ? flattenTips(data.era.tips) : [];
  // One idea of each kind (move, fuel, self-care, vibe) until asked for more.
  const shownTips = showAll ? allTips : allTips.filter((t, i) => allTips.findIndex((o) => o.category === t.category) === i);
  const daysLeft = data?.era.daysLeftInPhase ?? 0;

  return (
    <>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />
      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
        <ScreenHeader
          title="Your Era"
          right={
            data ? (
              <HeaderIconButton
                icon="share-social-outline"
                accessibilityLabel="Share my era"
                onPress={() => shareViewAsImage(shareRef, `I'm in my ${data.era.era.name} ${data.era.era.emoji} What era are you in?`, "era")}
              />
            ) : null
          }
        />
        {needsSetup ? (
          <EmptyState
            icon="calendar-heart"
            title="Let's find your era"
            message="Add your last period in the tracker and we'll tell you which era you're in, plus what to eat, move and vibe to."
            actionLabel="Open tracker"
            onAction={() => router.replace("/(app)/(dashboard)/tracker")}
          />
        ) : (
          <LoadingErrorState
            loading={loading}
            error={error}
            offline={offline}
            onRetry={() => reload()}
            loadingLabel="Reading your aura…"
            errorTitle="Couldn't load your era"
            skeleton={
              <View className="gap-4 px-6 pt-4">
                <SkeletonCard />
                <SkeletonCard />
              </View>
            }
          >
            {data ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 60 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => reload(true)} tintColor={colors.primary} />}
              >
                <View style={{ marginHorizontal: SIDE, marginTop: 12 }}>
                  {/* Aura card (also the share image, so no buttons inside it). */}
                  <View ref={shareRef} collapsable={false} style={{ borderRadius: 24, borderCurve: "continuous", ...getShadow(colors, isDark) }}>
                    <LinearGradient
                      colors={getHeroGradient(colors, isDark) as [string, string, string]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{ borderRadius: 24, borderCurve: "continuous", padding: 22, overflow: "hidden" }}
                    >
                      <View className="flex-row items-center justify-between">
                        <Text style={{ color: WHITE, opacity: 0.85, fontSize: 14, fontFamily: fonts.body, fontWeight: "600" }}>
                          {`Day ${data.era.cycleDay}${data.era.isEstimate ? " · estimated" : ""}`}
                        </Text>
                        <Text userText style={{ color: WHITE, opacity: 0.85, fontSize: 14, fontFamily: fonts.heading, fontWeight: "800" }}>Nura</Text>
                      </View>
                      <Text style={{ fontSize: 52, lineHeight: 64, marginTop: 26 }}>{data.era.era.emoji}</Text>
                      <Text accessibilityRole="header" style={{ color: WHITE, fontSize: 30, lineHeight: 36, letterSpacing: -0.8, fontFamily: fonts.heading, fontWeight: "800", marginTop: 10 }}>
                        {data.era.era.name}
                      </Text>
                      <Text style={{ color: WHITE, opacity: 0.9, fontSize: 15.5, lineHeight: 22, fontFamily: fonts.body, marginTop: 6 }}>
                        {data.era.era.tagline}
                      </Text>
                    </LinearGradient>
                  </View>

                  {/* What comes after, in one quiet line. */}
                  <Text style={{ marginTop: 14, textAlign: "center", color: colors.mutedText, fontSize: 14, lineHeight: 20, fontFamily: fonts.body }}>
                    <Text>{daysLeft === 0 ? "Last day of this era." : daysLeft === 1 ? "1 day left in this era." : `${daysLeft} days left in this era.`}</Text>
                    {" "}
                    <Text>{`Next: ${data.era.nextEra.name}`}</Text>
                  </Text>
                </View>

                <View style={{ marginHorizontal: SIDE, marginTop: 32 }}>
                  <SectionHeader title="Try today" />
                  {allTips.length ? (
                    <View style={{ backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous", paddingVertical: 4, ...getShadow(colors, isDark) }}>
                      {shownTips.map((item, i) => (
                        <TipRow key={item.key} item={item} done={tried.has(item.key)} onToggle={toggle} color={colors.primary} last={i === shownTips.length - 1} />
                      ))}
                    </View>
                  ) : (
                    <EmptyState compact icon="lightbulb-outline" title="No tips here yet" message="Check back tomorrow for new ideas." />
                  )}
                  {shownTips.length < allTips.length ? (
                    <Button label="More ideas" variant="ghost" size="md" onPress={() => setShowAll(true)} style={{ marginTop: 6 }} />
                  ) : null}
                </View>

                <Text className="mt-4 text-center" style={{ color: colors.mutedText, fontSize: 13.5, fontFamily: fonts.body, lineHeight: 16, paddingHorizontal: 32 }}>
                  General wellness ideas, not medical advice.
                </Text>
              </ScrollView>
            ) : null}
          </LoadingErrorState>
        )}
      </SafeAreaView>
    </>
  );
}

function CheckCircle({ done, color }: { done: boolean; color: string }) {
  const { colors } = useTheme();
  return (
    <View
      className="items-center justify-center rounded-full"
      style={{ width: 24, height: 24, marginTop: 2, backgroundColor: done ? color : "transparent", borderColor: done ? color : colors.border, borderWidth: 1.5 }}
    >
      {done ? <Icon set="feather" name="check" size={14} color={WHITE} /> : null}
    </View>
  );
}

/** A tip as an open list row the user can tick off as tried today. */
function TipRow({ item, done, onToggle, color, last }: { item: FlatTip; done: boolean; onToggle: (key: string) => void; color: string; last: boolean }) {
  const { colors, fonts } = useTheme();
  const { tip } = item;
  return (
    <TouchableOpacity
      onPress={() => onToggle(item.key)}
      activeOpacity={0.6}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`${tip.title}. ${tip.body}`}
      accessibilityHint={done ? "Marks it as not tried" : "Marks it as tried today"}
      className="flex-row items-start"
      style={{ paddingHorizontal: 16, paddingVertical: 14, gap: 12 }}
    >
      <View className="items-center justify-center" style={{ width: 34, height: 40 }}>
        <Text style={{ fontSize: 24 }}>{tip.emoji || CATEGORY_EMOJI[item.category]}</Text>
      </View>
      <View className="flex-1" style={{ opacity: done ? 0.55 : 1 }}>
        <Text style={{ color: colors.foreground, fontSize: 15, fontFamily: fonts.body, fontWeight: "700" }}>{tip.title}</Text>
        {tip.body ? <Text style={{ color: colors.mutedText, fontSize: 13.5, lineHeight: 19, fontFamily: fonts.body, marginTop: 2 }}>{tip.body}</Text> : null}
      </View>
      <CheckCircle done={done} color={color} />
      {!last ? (
        <View style={{ position: "absolute", bottom: 0, left: 16 + 34 + 12, right: 0, height: 1, backgroundColor: colors.track }} />
      ) : null}
    </TouchableOpacity>
  );
}
