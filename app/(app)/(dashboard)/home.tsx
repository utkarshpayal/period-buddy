import { WeekdayLetter } from "../../../components/TranslatedText";
import { invalidateQueries } from "../../../lib/queryCache";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StatusBar,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../../components/auth-context";
import { genZLabel, useGenZLabel, useGenZMode } from "../../../components/genz-mode";
import { FeatureGallery } from "../../../components/FeatureGallery";
import { ColumnLabel } from "../../../components/ColumnLabel";
import { SkeletonBlock, SkeletonCard } from "../../../components/Skeleton";
import StatCard from "../../../components/StatCard";
import { StatStrip } from "../../../components/StatStrip";
import { useTheme } from "../../../components/theme";
import { getGlow, getShadow } from "../../../components/ui-tokens";
import { GreetingHeader } from "../../../components/GreetingHeader";
import { CycleCard } from "../../../components/CycleCard";
import { useUserStats } from "../../../hooks/useUserStats";
import { useDataRefresh } from "../../../hooks/useDataRefresh";
import {
  cycleApi,
  partnerApi,
  type Predictions,
} from "../../../lib/api";
import { getCyclePhase, type CyclePhase } from "../../../lib/cycle";
import { PHASE_COPY } from "../../../lib/cycleCopy";
import { cycleHealthFacts, cycleSummary, homeFocus } from "../../../lib/homeFocus";
import { isMinor } from "../../../lib/analyticsConsent";
import { guardRoute } from "../../../lib/launchGuard";
import { Button } from "../../../components/Button";
import { addDays } from "../../../lib/cycleCalendar";
import { HomeSectionKey, isFeatureVisible, sectionText, shownSections } from "../../../lib/appConfig";
import { useViewer } from "../../../hooks/useViewer";
import { PromoPopup } from "../../../components/PromoPopup";
import { useAppConfig } from "../../../components/app-config";
import { PromoBanners } from "../../../components/PromoBanners";
import { useContentWidth } from "../../../lib/layout";
import { useHomeLayout } from "../../../components/home-layout";
import { applyHomeLayout, shortcutTiles } from "../../../lib/homeLayout";
import { useQuickLog } from "../../../hooks/useQuickLog";
import { SectionHeader } from "../../../components/ScreenHeader";
import { HomeShortcuts } from "../../../components/HomeShortcuts";
import { QuickLogButtons } from "../../../components/QuickLogButtons";
import { EmptyState } from "../../../components/EmptyState";
import { buildCurrentWeekStrip } from "../../../lib/weekStrip";
import { compactRange, dateFromDayKey } from "../../../lib/format";
import { useTodayKey } from "../../../hooks/useTodayKey";
import { useSecureScreen } from "../../../lib/screenPrivacy";
import { Icon } from "../../../components/Icon";
import Animated from "react-native-reanimated";
import { listEntering } from "../../../components/motion";

// The Cycle length card is narrower than Cycle health, so both peek in.
const TREND_CARD_WIDTH = 200;

// Only the unread total is needed for the bell's dot — ask for a single item
// and read the server's count (falls back to scanning what came back on a
// backend without pagination, which ignores `limit` and sends the newest 50).
async function fetchHasUnread() {
  const res = await partnerApi.getNotificationsPage({ page: 1, limit: 1 });
  return res.unreadCount !== undefined
    ? res.unreadCount > 0
    : res.notifications.some((n) => !n.isRead);
}

/**
 * "Oct 22-Oct 28" → "Oct 22–28", "Oct 30-Nov 5" → "Oct 30 – Nov 5", with
 * non-breaking spaces so the range never splits across lines.
 */

export default function Home() {
  useSecureScreen("home");
  const { colors, isDark, fonts } = useTheme();
  const { enabled: genZModeEnabled } = useGenZMode();
  const insightsLabel = useGenZLabel("Insights");
  const seeAllLabel = useGenZLabel("See all");
  const moreForYouLabel = useGenZLabel("More for you");
  const { user } = useAuth();
  // Home reuses useUserStats()'s dashboard fetch instead of independently
  // calling authApi.getDashboard() again on every mount (the two used to
  // race two copies of the same request).
  const { streakCount, dashboard, isLoading: isStatsLoading, refresh: refreshStats } = useUserStats();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // One-tap logging (hooks/useQuickLog.tsx): Log period saves straight away,
  // Symptoms and Mood open a small sheet; other buttons open the full log.
  // Above Nura in the corner, or she'd cover its Undo.
  const quick = useQuickLog({ toastBottom: Math.max(insets.bottom, 12) + 146 });
  const { periodLoggedToday, onQuickAction, loggedCount } = quick;
  const { config: appConfig, refresh: refreshAppConfig } = useAppConfig();
  const viewer = useViewer();
  // The CMS's blocks for this viewer, then the person's own hides/order on
  // top (Profile → Customize Home, lib/homeLayout.ts).
  const { layout: homeLayout, ready: homeLayoutReady } = useHomeLayout();
  const shownHome = applyHomeLayout(shownSections(appConfig, "home", viewer), homeLayout);
  const homeShortcuts = shortcutTiles(appConfig, viewer, homeLayout);
  const [predictions, setPredictions] = useState<Predictions | null>(null);
  // Goal and pregnancy mode from onboarding / cycle settings decide what the
  // cycle card leads with (lib/homeFocus.ts).
  const [settings, setSettings] = useState<Awaited<ReturnType<typeof cycleApi.getSettings>> | null>(null);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // False until the first predictions fetch settles, so the hero card and
  // insights show a skeleton instead of flashing local "Day 1" estimates.
  const [homeLoaded, setHomeLoaded] = useState(false);

  const loadHome = useCallback(async () => {
    // Settled independently so a slow notifications call never holds the
    // hero card / insights skeleton open.
    const predictionsTask = cycleApi
      .getPredictions()
      // A failed refresh keeps the last predictions: dropping them made the
      // hero fall back to made-up numbers.
      .then(setPredictions, () => {})
      .finally(() => setHomeLoaded(true));
    const notificationsTask = fetchHasUnread().then(setHasUnreadNotifications, () => {});
    const settingsTask = cycleApi.getSettings().then(setSettings, () => {});
    await Promise.all([predictionsTask, notificationsTask, settingsTask]);
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  // Home is a tab, so it stays mounted while the user logs days in the
  // tracker or reads notifications. Refetch quietly on return, keeping what's
  // on screen if a request fails. Streak/points refresh via useUserStats.
  useDataRefresh(["cycle", "notifications"], async () => {
    await Promise.allSettled([
      cycleApi.getPredictions().then(setPredictions),
      fetchHasUnread().then(setHasUnreadNotifications),
      cycleApi.getSettings().then(setSettings),
    ]);
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    invalidateQueries("cycle:predictions");
    invalidateQueries("auth:dashboard");
    try {
      // Also re-pulls the App CMS layout, so a just-published change can be
      // checked without restarting the app.
      await Promise.all([loadHome(), refreshStats(), refreshAppConfig()]);
    } finally {
      setRefreshing(false);
    }
  }, [loadHome, refreshStats, refreshAppConfig]);

  // These must reflect the signed-in account's real data only — never a
  // locally-cached demo/fallback number, which would silently show a
  // previous (or nonexistent) account's stats on this device/browser.
  const loggedDays = Math.max(dashboard?.trackedDays ?? 0, 0);
  const cycleDay = Math.max(
    predictions?.currentCycleDay ??
    dashboard?.predictions?.currentCycleDay ??
    1,
    1,
  );
  const expectedEndDate =
    predictions?.nextPeriodDate ??
    dashboard?.predictions?.nextPeriodDate ??
    "soon";
  const periodLength = predictions?.periodLength ?? 5;
  // Prefer the backend's authoritative phase (already computed from real
  // settings/logs); only fall back to a local estimate before it loads.
  const phaseKey =
    predictions?.currentPhase ??
    getCyclePhase(cycleDay, periodLength, predictions?.cycleLength ?? 28);
  const phaseCopy = PHASE_COPY[phaseKey as CyclePhase] ?? PHASE_COPY.luteal;
  const isLate = Boolean(predictions?.isLate);
  const daysLate = predictions?.daysLate ?? 0;
  const focus = homeFocus({
    goal: settings?.trackingGoal ?? null,
    minor: isMinor(user?.dateOfBirth),
    pregnancyMode: settings?.pregnancyMode,
  });
  const showConsultCard = isFeatureVisible(appConfig, "consultation", viewer);

  // The last three finished cycles, oldest first, for the Cycle length card.
  const recentLengths = useMemo(
    () => (predictions?.analyticsData ?? []).map((e) => e.length).filter((n) => n > 0).slice(-3),
    [predictions?.analyticsData],
  );
  const maxRecentLength = Math.max(...recentLengths, 1);

  // Only for the optional Forest stat: a game score, never shown as health.
  // Real facts about their cycles (range, regular or not) from the backend,
  // never a score.
  const summary = cycleSummary(
    homeLoaded && predictions
      ? {
          lengths: predictions.cycleLengthHistory?.length ? predictions.cycleLengthHistory.slice(-6) : recentLengths,
          isRegular: predictions.isRegular,
          outsideNormalRange: predictions.outsideNormalRange,
          normalCycleRange: predictions.normalCycleRange,
        }
      : null,
  );
  const health = cycleHealthFacts(
    homeLoaded && predictions
      ? {
          periodLength: predictions.periodLength,
          lastPeriodDays: predictions.lastPeriodDays,
          longPeriod: predictions.longPeriod,
          noPeriodTooLong: predictions.noPeriodTooLong,
          lengths: predictions.cycleLengthHistory?.length ? predictions.cycleLengthHistory.slice(-6) : recentLengths,
          confidence: predictions.confidence,
        }
      : null,
  );
  const summaryTone =
    summary.tone === "good"
      ? { color: colors.success, bg: colors.successLight }
      : summary.tone === "watch"
        ? { color: colors.warning, bg: colors.warningLight }
        : { color: colors.mutedText, bg: colors.surfaceSoft };

  // Same fertile-window pivot tracker.tsx's calendar uses, so the week strip
  // below agrees with the rest of the app instead of eyeballing its own
  // definition of "fertile".
  const cycleLength = predictions?.cycleLength ?? 28;
  const ovulationDayPivot = Math.max(periodLength + 1, cycleLength - 13);
  // Rolls over at midnight (and on returning to the app), so the strip and
  // "today" never stick on the day Home was first opened.
  const todayKey = useTodayKey();
  const cycleStartDate = useMemo(
    () =>
      predictions?.currentPeriodStartDateISO
        ? dateFromDayKey(predictions.currentPeriodStartDateISO)
        : addDays(dateFromDayKey(todayKey), -(cycleDay - 1)),
    [predictions?.currentPeriodStartDateISO, cycleDay, todayKey],
  );
  const weekStrip = useMemo(
    () =>
      buildCurrentWeekStrip(
        dateFromDayKey(todayKey),
        cycleStartDate,
        cycleLength,
        periodLength,
        ovulationDayPivot,
      ),
    [todayKey, cycleStartDate, cycleLength, periodLength, ovulationDayPivot],
  );
  const screenWidth = useContentWidth();
  // Leaves the next card peeking in at the right edge — the standard
  // "there's more, swipe" affordance instead of two full-width blocks
  // stacked back to back.
  const insightCardWidth = Math.min(290, screenWidth - 92);

  // Negative while late.
  const daysToPeriod = predictions?.isLate
    ? -(predictions.daysLate ?? 0)
    : predictions?.nextPeriodDaysAway ?? dashboard?.predictions?.nextPeriodDaysAway;
  // A number with a small muted unit after it ("1 day").
  const withUnit = (value: string, unit: string) => (
    <>
      {value}
      <Text style={{ fontSize: 13, fontWeight: "500", color: colors.mutedText }}>{` ${unit}`}</Text>
    </>
  );
  const stats = [
    { key: "streak", icon: "flame", color: colors.primary, bg: colors.primaryLight, value: withUnit(`${streakCount}`, streakCount === 1 ? "day" : "days"), label: "Day streak" },
    { key: "trackedDays", icon: "checkmark-done-outline", color: colors.info, bg: colors.infoLight, value: isStatsLoading ? "…" : `${loggedDays}`, label: "Days tracked" },
  ] as const;

  // Home's blocks, keyed by the App CMS section ids. The CMS decides their
  // order and which are shown (lib/appConfig.ts `homeSections`); the
  // defaults reproduce the original fixed layout. promo_* are banner slots.
  const homeSections: Record<HomeSectionKey, React.ReactNode> = {
    statPills: (
      <>
      {/* STATS: streak and days tracked; one split card on a narrow phone, so nothing is squeezed. */}
      {screenWidth < 375 ? (
        <StatStrip stats={[...stats]} style={{ marginHorizontal: 24, marginTop: 12, marginBottom: 24 }} />
      ) : (
        <View className="mx-6 mt-3 mb-6 flex-row" style={{ gap: 12 }}>
          {stats.map((stat) => (
            <StatCard
              key={stat.key}
              variant="tile"
              icon={stat.icon}
              iconColor={stat.color}
              iconBg={stat.bg}
              value={stat.value}
              label={stat.label}
              valueColor={colors.foreground}
              labelColor={colors.mutedText}
              valueFontFamily={fonts.heading}
              labelFontFamily={fonts.body}
              backgroundColor={colors.surface}
              containerStyle={getShadow(colors, isDark)}
            />
          ))}
        </View>
      )}
      </>
    ),
    weekStrip: (
      <>
      {/* WEEK STRIP: same meanings as the calendar, nothing more: today
          filled, period days rose, fertile days lavender. No dots or dashes. */}
      <View className="mx-6 mb-5 flex-row">
        {weekStrip.map((day, idx) => {
          const tint = day.isToday ? null : day.isPeriod ? { bg: colors.roseLight, fg: colors.primaryDark } : day.isFertile ? { bg: colors.secondaryLight, fg: colors.info } : null;
          return (
            <View key={idx} className="items-center" style={{ flex: 1, gap: 8 }}>
              <Text style={{ fontSize: 13, lineHeight: 16, fontWeight: day.isToday ? "800" : "600", letterSpacing: 0.4, color: day.isToday ? colors.primaryDark : colors.mutedText, fontFamily: fonts.body }}>
                <WeekdayLetter index={idx} />
              </Text>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: day.isToday ? colors.primary : tint?.bg ?? "transparent",
                  ...(day.isToday ? getGlow(colors.primary, isDark) : null),
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: day.isToday || tint ? "800" : "600",
                    fontVariant: ["tabular-nums"],
                    color: day.isToday ? colors.buttonText : tint?.fg ?? colors.foreground,
                    fontFamily: fonts.body,
                  }}
                >
                  {day.dayNumber}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
      </>
    ),
    promo_top: <PromoBanners placement="home_top" style={{ marginBottom: 16 }} />,
    phaseHero: (
      <>
      {/* CYCLE PHASE HERO CARD */}
      {!homeLoaded ? (
        <View className="mx-6 mb-6">
          <SkeletonBlock width="100%" height={150} radius={24} />
        </View>
      ) : (
      <CycleCard
        day={cycleDay}
        cycleLength={cycleLength}
        title={isLate ? `Period ${daysLate === 1 ? "1 day" : `${daysLate} days`} late` : phaseCopy.title}
        subtitle={isLate ? undefined : phaseCopy.medical}
        // Dates, not "6 day window": what people plan around. No fertile
        // dates when the cycle is too irregular to estimate them.
        facts={[
          !isLate && typeof daysToPeriod === "number" && daysToPeriod >= 0
            ? { label: "Next period", value: daysToPeriod === 0 ? "Today" : daysToPeriod === 1 ? "Tomorrow" : `In ${daysToPeriod} days`, detail: expectedEndDate }
            : { label: isLate ? "Was due" : "Next period", value: expectedEndDate },
          ...(focus.showFertile && !isLate && predictions?.fertileWindowRange && predictions.ovulationReliable !== false
            ? [{ label: focus.fertileLabel, value: compactRange(predictions.fertileWindowRange) }]
            : []),
        ]}
        footnote={focus.showFertile && !isLate ? focus.footnote ?? undefined : undefined}
      />
      )}
      </>
    ),
    quickActions: (
      <>
      {/* QUICK ACTIONS — the person's own buttons (lib/logFocus.ts), first one filled. */}
      <QuickLogButtons
        keys={homeLayout.quickLog}
        periodLoggedToday={periodLoggedToday}
        loggedCount={loggedCount}
        onPress={onQuickAction}
        style={{ marginHorizontal: 24, marginBottom: 28 }}
      />
      </>
    ),
    careCta: !showConsultCard ? null : (
      <>
      {/* TALK TO A GYNAECOLOGIST — the one way to a doctor on Home, worded
          for the person's goal (lib/homeFocus.ts). */}
      <View
        className="mx-6 mb-7 flex-row items-center"
        style={{ backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous", padding: 16, gap: 14, ...getShadow(colors, isDark) }}
      >
        <View style={{ width: 44, height: 44, borderRadius: 14, borderCurve: "continuous", backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center" }}>
          <Icon set="ion" name="medkit-outline" size={22} color={colors.primaryDark} />
        </View>
        <View className="flex-1" style={{ gap: 2 }}>
          <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={{ fontSize: 15, lineHeight: 20, fontWeight: "700", color: colors.foreground, fontFamily: fonts.heading }}>
            Talk to a gynaecologist
          </Text>
          <Text numberOfLines={3} maxFontSizeMultiplier={1.3} style={{ fontSize: 13, lineHeight: 18, color: colors.mutedText, fontFamily: fonts.body }}>
            {focus.careLine}
          </Text>
        </View>
        <Button
          label="Book"
          size="sm"
          variant="tonal"
          accessibilityLabel="Book a consult with a gynaecologist"
          onPress={() => {
            if (!guardRoute("/(app)/consultation")) router.push("/(app)/consultation");
          }}
        />
      </View>
      </>
    ),
    shortcuts:
      homeShortcuts.length === 0 ? null : (
        <>
          <SectionHeader
            title={genZLabel("Shortcuts", genZModeEnabled)}
            style={{ marginHorizontal: 24 }}
          />
          <HomeShortcuts tiles={homeShortcuts} style={{ marginBottom: 28 }} />
        </>
      ),
    promo_middle: <PromoBanners placement="home_middle" style={{ marginBottom: 18 }} />,
    insights: (
      <>
      {/* INSIGHTS — your cycles (range, regular or not) + recent cycle
          lengths as a peeking carousel; "See all" opens predictions. */}
      <View className="mb-5">
        <SectionHeader
          title={sectionText(shownHome, "insights", insightsLabel)}
          actionLabel={seeAllLabel}
          onAction={() => router.push("/(app)/predictions")}
          style={{ marginHorizontal: 24 }}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          // Room above and below the cards: a horizontal ScrollView clips its
          // children, so without it the cards' bottom edge and shadow get cut
          // and the next section sits on them.
          contentContainerStyle={{ paddingLeft: 24, paddingRight: 24, paddingTop: 6, paddingBottom: 16, gap: 12 }}
        >
          {!homeLoaded ? (
            <>
              <SkeletonCard style={{ width: insightCardWidth }} />
              <SkeletonCard style={{ width: TREND_CARD_WIDTH }} />
            </>
          ) : (
          <>
          {/* Cycle health: how her cycles are doing (usual length, regular or
              not, period length, spread, prediction confidence), from the
              backend, never a score or log counts. */}
          <View style={{ width: insightCardWidth, backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous", padding: 18, gap: 16, ...getShadow(colors, isDark) }}>
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 13.5, lineHeight: 18, fontWeight: "600", color: colors.mutedText, fontFamily: fonts.body }}>
                Cycle health
              </Text>
              <View className="flex-row items-center flex-wrap" style={{ gap: 8 }}>
                <Text style={{ fontSize: summary.value ? 26 : 17, lineHeight: summary.value ? 32 : 24, fontWeight: "800", letterSpacing: summary.value ? -0.8 : -0.2, fontVariant: ["tabular-nums"], color: colors.foreground, fontFamily: fonts.heading }}>
                  {summary.value ?? "Not enough data yet"}
                </Text>
                {summary.status ? (
                  <View style={{ backgroundColor: summaryTone.bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ fontSize: 13, fontWeight: "700", color: summaryTone.color, fontFamily: fonts.body }}>
                      {summary.status}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 18, color: colors.mutedText, fontFamily: fonts.body }}>
                {summary.line}
              </Text>
            </View>

            <View style={{ height: 1, backgroundColor: colors.track }} />

            <View className="flex-row items-center">
              {health.facts.map((fact, i) => (
                <View
                  key={fact.label}
                  className="flex-1 items-center"
                  style={{ gap: 2, borderLeftWidth: i === 0 ? 0 : 1, borderColor: colors.track }}
                >
                  <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: "800", letterSpacing: -0.3, fontVariant: ["tabular-nums"], color: fact.tone === "watch" ? colors.warning : colors.foreground, fontFamily: fonts.heading }}>
                    {fact.value}
                  </Text>
                  <ColumnLabel style={{ fontSize: 13, color: colors.mutedText, fontFamily: fonts.body }}>{fact.label}</ColumnLabel>
                </View>
              ))}
            </View>

            {health.alert ? (
              <Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 18, fontWeight: "600", color: colors.warning, fontFamily: fonts.body, marginTop: -4 }}>
                {health.alert}
              </Text>
            ) : null}
          </View>

          {/* Cycle length: the average plus the last three cycles as bars, newest solid. */}
          <View style={{ width: TREND_CARD_WIDTH, backgroundColor: colors.surface, borderRadius: 24, borderCurve: "continuous", padding: 18, gap: 12, ...getShadow(colors, isDark) }}>
            <Text style={{ fontSize: 13.5, lineHeight: 18, fontWeight: "600", color: colors.mutedText, fontFamily: fonts.body }}>
              Cycle length
            </Text>
            <Text style={{ fontSize: 32, lineHeight: 38, fontWeight: "800", letterSpacing: -1, fontVariant: ["tabular-nums"], color: colors.foreground, fontFamily: fonts.heading }}>
              {predictions?.cycleLength ?? 28}
              <Text style={{ fontSize: 13, fontWeight: "500", color: colors.mutedText }}> days avg</Text>
            </Text>
            <View
              className="flex-row items-end"
              style={{ height: 52, gap: 10 }}
              accessible
              accessibilityLabel={recentLengths.length ? `Last cycles: ${recentLengths.join(", ")} days` : "No past cycles yet"}
            >
              {recentLengths.length === 0 ? (
                <Text style={{ fontSize: 13, color: colors.mutedText, fontFamily: fonts.body }}>Shows after your next period</Text>
              ) : (
                recentLengths.map((length, idx) => (
                  <View
                    key={idx}
                    style={{
                      width: 16,
                      height: `${Math.max(20, (length / maxRecentLength) * 100)}%`,
                      borderRadius: 8,
                      backgroundColor: idx === recentLengths.length - 1 ? colors.primary : colors.primaryLight,
                    }}
                  />
                ))
              )}
            </View>
          </View>
          </>
          )}
        </ScrollView>
      </View>
      </>
    ),
    // The hubs' features themselves; everything else a hub has is behind See all.
    moreForYou: (
      <FeatureGallery
        except={homeLayout.hidden.includes("shortcuts") ? [] : homeShortcuts.map((t) => t.key)}
        title={sectionText(shownHome, "moreForYou", moreForYouLabel)}
      />
    ),
  };

  return (
    <>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor={colors.background}
      />

      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
        {/* FIXED HEADER - stays in place while body scrolls */}
        <GreetingHeader
          firstName={user?.firstName}
          lastName={user?.lastName}
          photo={user?.profilePicture}
          unread={hasUnreadNotifications}
          onOpenProfile={() => router.navigate("/(app)/(dashboard)/profile")}
          onOpenNotifications={() => router.push("/(app)/notifications")}
        />

        {/* SCROLLABLE BODY */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop: 10, paddingBottom: 176 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
        >
          {/* Wait for the person's saved layout so Home doesn't draw the default first. */}
          {!homeLayoutReady ? (
            <View className="mx-6 mt-3" style={{ gap: 16 }}>
              <SkeletonBlock width="100%" height={72} radius={20} />
              <SkeletonBlock width="100%" height={150} radius={24} />
            </View>
          ) : (
            // Sections fade up in order once the layout is known; later
            // refreshes keep the same keys, so they don't animate again.
            shownHome.map((section, i) => (
              <Animated.View key={section.key} entering={listEntering(i, 6)}>
                {homeSections[section.key]}
              </Animated.View>
            ))
          )}
          {homeLayoutReady && shownHome.every((s) => s.key.startsWith("promo_")) ? (
            <EmptyState
              icon="view-grid-outline"
              title="Your Home is empty"
              message="Turn blocks back on in Customize Home."
              actionLabel="Customize Home"
              onAction={() => router.push("/(app)/customize-home")}
            />
          ) : null}
        </ScrollView>
      </SafeAreaView>
      {quick.overlays}
      <PromoPopup />
    </>
  );
}
