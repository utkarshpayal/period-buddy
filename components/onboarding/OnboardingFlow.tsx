import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Pressable from "../PressableFeedback";
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { getFriendlyErrorMessage } from "../../lib/api";
import { requestNotificationPermissionAsync } from "../../lib/notifications";
import { secureGetItem, secureRemoveItem, secureSetItem } from "../../lib/secureStorage";
import {
  addDays,
  CYCLE_LENGTH_RANGE,
  currentCycleDay,
  estimateNextPeriod,
  EMPTY_DRAFT,
  GOAL_OPTIONS,
  onboardingDraftKey,
  parseDraft,
  PERIOD_LENGTH_RANGE,
  PERIOD_RANGE_OPTIONS,
  approximatePeriodStart,
  type OnboardingDraft,
  type TrackingGoal,
} from "../../lib/onboarding";
import { useTheme } from "../theme";
import { BirthdayInput } from "../BirthdayInput";
import { Chip, MonthCalendar, NumberStepper, OptionCard, PrimaryButton, ProgressBar, TextButton } from "./parts";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { CycleWheel } from "../CycleWheel";
import { GradientCard } from "../GradientCard";
import { Icon } from "../Icon";
import { LanguageToggle } from "../LanguageToggle";
import { NuraMark } from "../NuraMark";
import { getHeroGradient, getShadow } from "../ui-tokens";
import { motion } from "../motion";
import { router } from "expo-router";

export type OnboardingValues = {
  cycleLength: number;
  dateOfBirth: string;
  lastPeriodStartDate: string;
  periodLength: number;
  trackingGoal: TrackingGoal;
  trackingGoals: TrackingGoal[];
};

type OnboardingFlowProps = {
  userId?: string;
  firstName?: string;
  /** Saves the profile and cycle settings. Throws with a user-facing message on failure. */
  onSubmit: (values: OnboardingValues) => Promise<void>;
  /** Called from the finish screen once the user taps through. */
  onFinish: () => Promise<void> | void;
};

// Question order: purpose first (it frames the rest), then the cycle data
// predictions need, then the one profile field the backend requires. Phone
// and photo are intentionally not asked here (Profile → Edit profile).
const STEPS = ["goals", "lastPeriod", "periodLength", "cycleLength", "birthday"] as const;
type StepId = (typeof STEPS)[number] | "ready";

export function OnboardingFlow({ userId, firstName, onSubmit, onFinish }: OnboardingFlowProps) {
  const { colors, fonts, isDark } = useTheme();
  // The footer sits on the keyboard, not on the home-indicator inset, while it is open.
  const insets = useSafeAreaInsets();
  const draftKey = onboardingDraftKey(userId);
  const [draft, setDraft] = useState<OnboardingDraft>(EMPTY_DRAFT);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isSaving, setIsSaving] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showRanges, setShowRanges] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const today = useMemo(() => new Date(), []);
  const stepId: StepId = isDone ? "ready" : STEPS[draft.stepIndex];
  const name = firstName && firstName.trim() && firstName !== "Nura" ? firstName.trim() : "";

  // Resume where the user left off if the app was closed mid-setup.
  useEffect(() => {
    let cancelled = false;
    secureGetItem(draftKey)
      .then((raw) => {
        if (cancelled) return;
        const saved = parseDraft(raw, STEPS.length);
        setDraft(saved);
        setShowRanges(Boolean(saved.periodRange));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setHasLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [draftKey]);

  useEffect(() => {
    if (!hasLoaded || isDone) return;
    secureSetItem(draftKey, JSON.stringify(draft)).catch(() => {});
  }, [draft, draftKey, hasLoaded, isDone]);

  const update = useCallback((patch: Partial<OnboardingDraft>) => {
    setErrorMessage("");
    setDraft((current) => ({ ...current, ...patch }));
  }, []);

  const onBirthdayChange = useCallback((dateOfBirth: string) => update({ dateOfBirth }), [update]);

  const goTo = useCallback((index: number) => {
    setErrorMessage("");
    setDirection(index > draft.stepIndex ? 1 : -1);
    setDraft((current) => ({ ...current, stepIndex: index }));
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [draft.stepIndex]);

  const goBack = useCallback(() => {
    // Mid-save, swallow Back: returning false would let Android exit the app
    // while the profile is still being written.
    if (isSaving) return true;
    if (isDone || draft.stepIndex === 0) return false;
    goTo(draft.stepIndex - 1);
    return true;
  }, [draft.stepIndex, goTo, isDone, isSaving]);

  // Android hardware back steps backwards instead of leaving the app.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", goBack);
    return () => subscription.remove();
  }, [goBack]);

  async function submit() {
    const goals: TrackingGoal[] = draft.goals.length ? draft.goals : ["track_period"];
    const lastPeriodStartDate =
      draft.lastPeriodStartDate || approximatePeriodStart(draft.periodRange ?? "this_week", today);

    setIsSaving(true);
    setErrorMessage("");
    try {
      await onSubmit({
        cycleLength: draft.cycleLength,
        dateOfBirth: draft.dateOfBirth,
        lastPeriodStartDate,
        periodLength: draft.periodLength,
        trackingGoal: goals[0],
        trackingGoals: goals,
      });
      secureRemoveItem(draftKey).catch(() => {});
      setDraft((current) => ({ ...current, lastPeriodStartDate }));
      setDirection(1);
      setIsDone(true);
    } catch (error) {
      setErrorMessage(getFriendlyErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  function next() {
    if (draft.stepIndex < STEPS.length - 1) goTo(draft.stepIndex + 1);
    else submit();
  }

  async function finish(thenImport = false) {
    setIsFinishing(true);
    setErrorMessage("");
    try {
      // The soft ask above explains why; the OS prompt follows. The push
      // token itself is uploaded by auth-context once setup is complete.
      await requestNotificationPermissionAsync().catch(() => null);
      await onFinish();
      // Switched from Clue or Flo: their history makes predictions right from day one.
      if (thenImport) setTimeout(() => router.push("/(app)/import-data"), 0);
    } catch {
      setErrorMessage("We couldn't open the app just now. Please try again.");
    } finally {
      setIsFinishing(false);
    }
  }

  if (!hasLoaded) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  const canContinue =
    stepId === "lastPeriod" ? Boolean(draft.lastPeriodStartDate || draft.periodRange) :
    stepId === "birthday" ? Boolean(draft.dateOfBirth) :
    true;

  const entering = (direction > 0 ? FadeInRight : FadeInLeft).duration(260);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />
      <View style={{ flex: 1 }}>

        {/* Top bar: back · progress · skip */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 24, paddingTop: 8, height: 52 }}>
          {stepId !== "ready" && draft.stepIndex > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous question"
              hitSlop={8}
              onPress={goBack}
              style={({ pressed }) => ({
                width: 38,
                height: 38,
                borderRadius: 19,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.surface,
                ...getShadow(colors, isDark),
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon set="ion" name="chevron-back" size={20} color={colors.foreground} />
            </Pressable>
          ) : (
            <NuraMark size={30} />
          )}
          <ProgressBar step={stepId === "ready" ? STEPS.length : draft.stepIndex} total={STEPS.length} />
          <LanguageToggle />
        </View>

        <KeyboardAwareScrollView
          bottomOffset={150}
          ref={scrollRef}
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View key={stepId} entering={entering}>
            {stepId === "goals" ? (
              <>
                <StepTitle
                  title={name ? `Hi ${name}, what brings you to Nura?` : "What brings you to Nura?"}
                  subtitle="Pick all that apply."
                />
                <View style={{ gap: 10 }}>
                  {GOAL_OPTIONS.map((goal) => {
                    const selected = draft.goals.includes(goal.value);
                    return (
                      <OptionCard
                        key={goal.value}
                        icon={goal.icon}
                        label={goal.label}
                        hint={goal.hint}
                        multi
                        selected={selected}
                        onPress={() =>
                          update({
                            goals: selected ? draft.goals.filter((value) => value !== goal.value) : [...draft.goals, goal.value],
                          })
                        }
                      />
                    );
                  })}
                </View>
              </>
            ) : null}

            {stepId === "lastPeriod" ? (
              <>
                <StepTitle
                  title="When did your last period start?"
                  subtitle="Tap the first day. A close guess is fine."
                />
                <MonthCalendar
                  selectedKey={draft.lastPeriodStartDate}
                  highlightLength={draft.periodLength}
                  minDate={addDays(today, -365)}
                  maxDate={today}
                  onSelect={(dateKey) => {
                    setShowRanges(false);
                    update({ lastPeriodStartDate: dateKey, periodRange: null });
                  }}
                />

                {showRanges ? (
                  <Animated.View entering={FadeInDown.duration(motion.duration.base)} style={{ marginTop: 20 }}>
                    <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: "800", fontFamily: fonts.body, marginBottom: 10 }}>
                      Roughly when was it?
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                      {PERIOD_RANGE_OPTIONS.map((range) => (
                        <Chip
                          key={range.value}
                          label={range.label}
                          selected={draft.periodRange === range.value}
                          onPress={() => update({ periodRange: range.value, lastPeriodStartDate: "" })}
                        />
                      ))}
                    </View>
                    <Text style={{ color: colors.mutedText, fontSize: 13, lineHeight: 18, fontFamily: fonts.body, marginTop: 10 }}>
                      No problem, we&apos;ll refine it as you log.
                    </Text>
                  </Animated.View>
                ) : (
                  <View style={{ marginTop: 12 }}>
                    <TextButton label="I don't remember exactly" onPress={() => setShowRanges(true)} />
                  </View>
                )}
              </>
            ) : null}

            {stepId === "periodLength" ? (
              <>
                <StepTitle title="How many days does your period usually last?" subtitle="Count from the first day of bleeding to the last." />
                <View style={{ marginTop: 16 }}>
                  <NumberStepper
                    value={draft.periodLength}
                    min={PERIOD_LENGTH_RANGE.min}
                    max={PERIOD_LENGTH_RANGE.max}
                    unit={draft.periodLength === 1 ? "day" : "days"}
                    quickPicks={[3, 4, 5, 6, 7]}
                    wheel={{ days: 28, periodDays: draft.periodLength }}
                    onChange={(value) => update({ periodLength: value })}
                  />
                </View>
              </>
            ) : null}

            {stepId === "cycleLength" ? (
              <>
                <StepTitle
                  title="How long is your cycle?"
                  subtitle="From the first day of one period to the first day of the next."
                />
                <View style={{ marginTop: 16 }}>
                  <NumberStepper
                    value={draft.cycleLength}
                    min={CYCLE_LENGTH_RANGE.min}
                    max={CYCLE_LENGTH_RANGE.max}
                    unit="days"
                    quickPicks={[26, 28, 30, 32, 35]}
                    wheel={{ days: draft.cycleLength, periodDays: draft.periodLength }}
                    onChange={(value) => update({ cycleLength: value })}
                  />
                </View>
              </>
            ) : null}

            {stepId === "birthday" ? (
              <>
                <StepTitle
                  title="When's your birthday?"
                  subtitle="So Nura's advice and answers fit your age."
                />
                <BirthdayInput autoFocus value={draft.dateOfBirth} onChange={onBirthdayChange} />
              </>
            ) : null}

            {stepId === "ready" ? (
              <ReadyStep
                name={name}
                lastPeriodStartDate={draft.lastPeriodStartDate}
                cycleLength={draft.cycleLength}
                periodLength={draft.periodLength}
                isEstimate={Boolean(draft.periodRange)}
              />
            ) : null}
          </Animated.View>
        </KeyboardAwareScrollView>

        {/* Pinned footer */}
        {/* Rides on top of the keyboard while it is open. */}
        <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12, gap: 6 }}>
          {errorMessage ? (
            <Animated.View
              entering={FadeIn.duration(motion.duration.fast)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                padding: 12,
                borderRadius: 14, borderCurve: "continuous",
                backgroundColor: colors.dangerLight,
                marginBottom: 6,
              }}
            >
              <Icon set="ion" name="alert-circle" size={16} color={colors.danger} />
              <Text style={{ flex: 1, color: colors.danger, fontSize: 13, fontWeight: "700", fontFamily: fonts.body }}>
                {errorMessage}
              </Text>
            </Animated.View>
          ) : null}

          {stepId === "ready" ? (
            <>
              <PrimaryButton label="Start tracking" loading={isFinishing} onPress={() => finish()} />
              <TextButton label="Used Clue or Flo? Bring your history" onPress={() => finish(true)} />
            </>
          ) : (
            <PrimaryButton
              label={stepId === "birthday" ? (errorMessage ? "Try again" : "Finish") : "Continue"}
              icon={stepId === "birthday" ? "checkmark" : "arrow-forward"}
              disabled={!canContinue}
              loading={isSaving}
              onPress={next}
            />
          )}

          {/* Keeps the button in the same spot on every step. */}
          <View style={{ height: 36, justifyContent: "center" }}>
            {stepId === "periodLength" || stepId === "cycleLength" ? (
              <TextButton
                label="Not sure, use the average"
                onPress={() => {
                  update(stepId === "periodLength" ? { periodLength: EMPTY_DRAFT.periodLength } : { cycleLength: EMPTY_DRAFT.cycleLength });
                  next();
                }}
              />
            ) : null}
          </View>
        </View>
        </KeyboardStickyView>
      </View>
    </SafeAreaView>
  );
}

function StepTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ marginBottom: 24 }}>
      <Text
        accessibilityRole="header"
        style={{ color: colors.foreground, fontSize: 27, lineHeight: 34, fontWeight: "800", letterSpacing: -0.7, fontFamily: fonts.heading }}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text style={{ color: colors.mutedText, fontSize: 15, lineHeight: 22, marginTop: 8, fontFamily: fonts.body }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

type ReadyStepProps = {
  name: string;
  lastPeriodStartDate: string;
  cycleLength: number;
  periodLength: number;
  isEstimate: boolean;
};

function ReadyStep({ name, lastPeriodStartDate, cycleLength, periodLength, isEstimate }: ReadyStepProps) {
  const { colors, fonts, isDark } = useTheme();
  const { date, daysAway } = estimateNextPeriod(lastPeriodStartDate, cycleLength);
  const cycleDay = currentCycleDay(lastPeriodStartDate, cycleLength);

  const nextLabel = date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" });

  return (
    <View>
      <Animated.View entering={FadeInDown.duration(motion.duration.slow)}>
        <StepTitle
          title={name ? `You're all set, ${name}` : "You're all set"}
          subtitle="Here's your first prediction. It gets sharper every time you log."
        />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).duration(motion.duration.slow)}>
        <GradientCard colors={getHeroGradient(colors, isDark)} style={{ alignItems: "center", paddingHorizontal: 20, paddingTop: 24, paddingBottom: 20 }}>
          <CycleWheel days={cycleLength} periodDays={periodLength} today={cycleDay} size={216} onBerry>
            <Text style={{ color: "rgba(255,255,255,0.76)", fontSize: 14, fontWeight: "500", fontFamily: fonts.body }}>
              {daysAway === 0 ? "Period expected" : "Period in"}
            </Text>
            <Text style={{ color: "#FFFFFF", fontSize: 34, lineHeight: 42, fontWeight: "800", letterSpacing: -1.2, fontFamily: fonts.heading }}>
              {daysAway === 0 ? "Today" : daysAway === 1 ? "1 day" : `${daysAway} days`}
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.76)", fontSize: 13, fontWeight: "500", fontFamily: fonts.body }}>{`Cycle day ${cycleDay}`}</Text>
          </CycleWheel>
          <View style={{ alignSelf: "stretch", height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.24)", marginTop: 20, marginBottom: 16 }} />
          <View style={{ alignSelf: "stretch", flexDirection: "row", gap: 16 }}>
            <Stat label={isEstimate ? "Next period (estimate)" : "Next period"} value={nextLabel} />
            <Stat label="Your cycle" value={`${cycleLength} days`} />
          </View>
        </GradientCard>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.delay(220).duration(motion.duration.slow)}
        style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 20, paddingHorizontal: 4 }}
      >
        <Icon set="ion" name="notifications-outline" size={20} color={colors.primary} />
        <Text style={{ flex: 1, color: colors.mutedText, fontSize: 14, lineHeight: 20, fontFamily: fonts.body }}>
          We&apos;ll give you a heads-up 2 days before your period starts.
        </Text>
      </Animated.View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { fonts } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: "rgba(255,255,255,0.76)", fontSize: 13, fontFamily: fonts.body }}>{label}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700", marginTop: 3, fontFamily: fonts.heading }}>{value}</Text>
    </View>
  );
}
