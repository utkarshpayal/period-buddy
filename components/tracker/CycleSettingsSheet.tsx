import React, { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { ScrollView, Switch, Text, TouchableOpacity, View } from "react-native";
import { BottomSheet } from "../BottomSheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cycleApi, getFriendlyErrorMessage, type CycleSettings } from "../../lib/api";
import { addDays, DEFAULT_CYCLE_LENGTH } from "../../lib/cycleCalendar";
import { dateFromDayKey, getDateKey } from "../../lib/format";
import { AppModalHost } from "../modals/AppModalHost";
import { MonthCalendar } from "../onboarding/parts";
import { SectionHeader } from "../ScreenHeader";
import { useTheme } from "../theme";
import { getShadow } from "../ui-tokens";
import { showErrorToast } from "../../lib/toast";
import { Icon } from "../Icon";
import { Button } from "../Button";
import { Chip } from "../Chip";

const TRACKING_GOALS: { id: NonNullable<CycleSettings["trackingGoal"]>; label: string }[] = [
  { id: "track_period", label: "Track my period" },
  { id: "avoid_pregnancy", label: "Avoid pregnancy" },
  { id: "achieve_pregnancy", label: "Get pregnant" },
  { id: "manage_symptoms", label: "Manage symptoms" },
  { id: "general_health", label: "General health" },
];

function formatSettingsDate(value?: string) {
  if (!value) return getDateKey(new Date());
  // A stored day ("…T00:00:00.000Z") is that calendar day; going through
  // new Date() would shift it back a day west of UTC on every save.
  const parsedDate = dateFromDayKey(value);
  if (Number.isNaN(parsedDate.getTime())) return value.slice(0, 10);
  return getDateKey(parsedDate);
}

/** A titled white card, like every settings list in the app. `bare` for content that is already a card. */
function SettingsSection({ children, title, bare }: { children: React.ReactNode; title: string; bare?: boolean }) {
  const { colors, isDark } = useTheme();
  return (
    <View>
      <SectionHeader title={title} />
      {bare ? children : <View style={{ borderRadius: 24, borderCurve: "continuous", padding: 16, backgroundColor: colors.surface, ...getShadow(colors, isDark) }}>{children}</View>}
    </View>
  );
}

// Pill-shaped +/- stepper shared by Cycle length, Period length, and the
// "remind me before" day count.
function PillStepper({
  max,
  min,
  onChange,
  size = "md",
  suffix,
  value,
}: {
  max: number;
  min: number;
  onChange: (next: string) => void;
  size?: "md" | "sm";
  suffix: string;
  value: string;
}) {
  const { colors, fonts } = useTheme();
  const isSmall = size === "sm";
  const buttonSize = isSmall ? 32 : 36;

  function adjust(delta: -1 | 1) {
    const current = Number.parseInt(value, 10);
    const next = Math.min(
      max,
      Math.max(min, (Number.isNaN(current) ? min : current) + delta),
    );
    onChange(String(next));
  }

  return (
    <View
      className="flex-row items-center rounded-full overflow-hidden"
      style={{ backgroundColor: colors.surfaceSoft }}
    >
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Decrease"
        activeOpacity={0.8}
        className="items-center justify-center"
        onPress={() => adjust(-1)}
        style={{ height: buttonSize, width: buttonSize }}
      >
        <Icon set="feather"
          name="minus"
          size={isSmall ? 13 : 14}
          color={colors.foreground}
        />
      </TouchableOpacity>
      <View
        className="items-center justify-center"
        style={{
          height: buttonSize,
          minWidth: isSmall ? 66 : 74,
          paddingHorizontal: isSmall ? 8 : 12,
        }}
      >
        <Text
          className={isSmall ? "text-xs font-black" : "text-sm font-black"}
          style={{ color: colors.foreground, fontFamily: fonts.mono }}
        >
          {value} {suffix}
        </Text>
      </View>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Increase"
        activeOpacity={0.8}
        className="items-center justify-center"
        onPress={() => adjust(1)}
        style={{ height: buttonSize, width: buttonSize }}
      >
        <Icon set="feather"
          name="plus"
          size={isSmall ? 13 : 14}
          color={colors.foreground}
        />
      </TouchableOpacity>
    </View>
  );
}

// Row with a label/description on the left and a Switch on the right, used
// for every toggle in the Notifications card.
function SettingsToggleRow({
  description,
  label,
  onValueChange,
  value,
}: {
  description?: string;
  label: string;
  onValueChange: (next: boolean) => void;
  value: boolean;
}) {
  const { colors, fonts } = useTheme();

  return (
    <View className="flex-row items-center justify-between gap-4">
      <View className="flex-1">
        <Text
          style={{ fontSize: 15, fontWeight: "700", color: colors.foreground, fontFamily: fonts.body }}
        >
          {label}
        </Text>
        {description ? (
          <Text
            style={{ marginTop: 2, fontSize: 13, lineHeight: 18, color: colors.mutedText, fontFamily: fonts.body }}
          >
            {description}
          </Text>
        ) : null}
      </View>
      <Switch
        {...({ activeThumbColor: "#FFFFFF" } as object)}
        onValueChange={onValueChange}
        thumbColor="#FFFFFF"
        accessibilityLabel={label}
        trackColor={{ false: colors.border, true: colors.primary }}
        value={value}
      />
    </View>
  );
}

/**
 * The Tracker's Cycle Settings bottom sheet. The form is filled from
 * `settings` each time the sheet opens, or when they first load (not on every refetch, which would
 * wipe edits in progress); `onSaved` gets the server's copy.
 */
export function CycleSettingsSheet({
  visible,
  settings,
  loading,
  onClose,
  onSaved,
}: {
  visible: boolean;
  settings: CycleSettings | null;
  /** The saved settings haven't arrived yet: saving now would replace them with defaults. */
  loading: boolean;
  onClose: () => void;
  onSaved: (settings: CycleSettings) => void;
}) {
  const { colors, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const [settingsSaving, setSettingsSaving] = useState(false);
  const savingRef = useRef(false);
  const [lastPeriodStartDate, setLastPeriodStartDate] = useState(() => getDateKey(new Date()));
  const [cycleLengthInput, setCycleLengthInput] = useState(String(DEFAULT_CYCLE_LENGTH));
  const [periodLengthInput, setPeriodLengthInput] = useState("5");
  const [pregnancyMode, setPregnancyMode] = useState(false);
  const [trackingGoal, setTrackingGoal] = useState<CycleSettings["trackingGoal"]>("track_period");

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  useEffect(() => {
    if (!visible) return;
    const s = settingsRef.current;
    setLastPeriodStartDate(formatSettingsDate(s?.lastPeriodStartDate));
    setCycleLengthInput(String(s?.cycleLength ?? DEFAULT_CYCLE_LENGTH));
    setPeriodLengthInput(String(s?.periodLength ?? 5));
    setPregnancyMode(s?.pregnancyMode ?? false);
    setTrackingGoal(s?.trackingGoal ?? "track_period");
    // Again once the saved settings arrive, for a sheet opened before them.
  }, [visible, loading]);

  async function save() {
    if (savingRef.current || loading) return;
    const cleanedDate = lastPeriodStartDate.trim();
    const cycleLength = Number.parseInt(cycleLengthInput, 10);
    const periodLength = Number.parseInt(periodLengthInput, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanedDate)) {
      showErrorToast("Pick the day your last period started.");
      return;
    }
    if (Number.isNaN(cycleLength) || cycleLength < 20 || cycleLength > 45) {
      showErrorToast("Cycle length should be between 20 and 45 days.");
      return;
    }
    if (Number.isNaN(periodLength) || periodLength < 1 || periodLength > 10) {
      showErrorToast("Period length should be between 1 and 10 days.");
      return;
    }

    savingRef.current = true;
    setSettingsSaving(true);
    try {
      const saved = await cycleApi.saveSettings({
        cycleLength,
        lastPeriodStartDate: cleanedDate,
        periodLength,
        // Reminder switches live on the Notifications screen, which saves
        // them itself; leaving them out here keeps this save from undoing them.
        pregnancyMode,
        trackingGoal,
      });
      onSaved(saved);
      onClose();
    } catch (error) {
      showErrorToast(getFriendlyErrorMessage(error));
    } finally {
      savingRef.current = false;
      setSettingsSaving(false);
    }
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={() => onClose()}
      backdropLabel="Close cycle settings"
      style={{ maxHeight: "88%" }}
      overlay={visible ? <AppModalHost inline /> : null}
    >

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 24, paddingBottom: Math.max(insets.bottom, 12) + 20 }}
      >
        <View className="flex-row items-center justify-between" style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={{ flexShrink: 1, fontSize: 20, lineHeight: 28, fontWeight: "700", letterSpacing: -0.5, color: colors.foreground, fontFamily: fonts.heading }}>
            Cycle settings
          </Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close cycle settings" onPress={() => onClose()} hitSlop={12}>
            <Icon set="ion" name="close" size={22} color={colors.mutedText} />
          </TouchableOpacity>
        </View>

        <View style={{ marginTop: 20, gap: 24 }}>
          {/* Cycle Information */}
          <SettingsSection title="Your cycle">
            <View style={{ gap: 16 }}>
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1">
                  <Text
                    style={{ fontSize: 15, fontWeight: "700", color: colors.foreground, fontFamily: fonts.body }}
                  >
                    Cycle length
                  </Text>
                </View>
                <PillStepper
                  max={45}
                  min={20}
                  onChange={setCycleLengthInput}
                  suffix="days"
                  value={cycleLengthInput}
                />
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1">
                  <Text
                    style={{ fontSize: 15, fontWeight: "700", color: colors.foreground, fontFamily: fonts.body }}
                  >
                    Period length
                  </Text>
                </View>
                <PillStepper
                  max={10}
                  min={1}
                  onChange={setPeriodLengthInput}
                  suffix="days"
                  value={periodLengthInput}
                />
              </View>
            </View>
          </SettingsSection>

          {/* Last Period */}
          <SettingsSection bare title="Last period started">
            <MonthCalendar
              selectedKey={lastPeriodStartDate}
              highlightLength={Number.parseInt(periodLengthInput, 10) || 5}
              minDate={addDays(new Date(), -365)}
              maxDate={new Date()}
              onSelect={setLastPeriodStartDate}
            />
          </SettingsSection>

          {/* Tracking Goal */}
          <SettingsSection title="Your goal">
            <View className="flex-row flex-wrap gap-2">
              {TRACKING_GOALS.map((goal) => {
                const isSelected = trackingGoal === goal.id;
                return (
                  <Chip key={goal.id} label={goal.label} selected={isSelected} onPress={() => setTrackingGoal(goal.id)} accessibilityRole="radio" />
                );
              })}
            </View>
          </SettingsSection>

          {/* Notifications */}
          <SettingsSection title="Reminders and pregnancy">
            <View style={{ gap: 16 }}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Choose your reminders"
                onPress={() => {
                  onClose();
                  router.push("/notification-settings");
                }}
                className="flex-row items-center"
                style={{ gap: 12 }}
              >
                <Icon set="ion" name="notifications-outline" size={20} color={colors.primary} />
                <View className="flex-1">
                  <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground, fontFamily: fonts.body }}>Choose your reminders</Text>
                  <Text style={{ fontSize: 13, color: colors.mutedText, fontFamily: fonts.body }}>Period, phase, symptom and health alerts</Text>
                </View>
                <Icon set="ion" name="chevron-forward" size={17} color={colors.mutedText} />
              </TouchableOpacity>

              {/* Pregnancy Mode */}
              <SettingsToggleRow
                description="Pauses period, fertility and cycle reminders."
                label="Pregnancy mode"
                onValueChange={setPregnancyMode}
                value={pregnancyMode}
              />
            </View>
          </SettingsSection>
        </View>

        <Button label="Save cycle settings" onPress={save} loading={settingsSaving || loading} fullWidth style={{ marginTop: 24 }} />
      </ScrollView>
    </BottomSheet>
  );
}
