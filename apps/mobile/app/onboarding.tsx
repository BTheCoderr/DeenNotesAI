import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePrayerToday } from "../src/api/hooks/usePrayerToday";
import type { PrayerName } from "../src/api/types";
import { CityPicker } from "../src/components/prayer/CityPicker";
import type { OnboardingAnswersContract } from "../src/contracts/onboarding";
import { Button, IconButton } from "../src/design-system/Button";
import { ProgressDots } from "../src/design-system/Chrome";
import { GhostMark, LaunchMark } from "../src/design-system/Mark";
import { Row } from "../src/design-system/Row";
import { ErrorNote } from "../src/design-system/Status";
import { Text } from "../src/design-system/Text";
import { Wordmark } from "../src/design-system/Wordmark";
import { REMINDERS_BLOCKED, type ReminderPrayer } from "../src/hooks/usePrayerReminders";
import { useMobileSession } from "../src/hooks/useMobileSession";
import { supabase } from "../src/lib/supabase";
import { hasAnalyticsConsent } from "../src/lib/analytics/analytics-consent";
import { logProductEvent } from "../src/lib/analytics/mobile-product-events";
import { isPrayerLocationConfigured } from "../src/contracts/prayer-location";
import { readMobilePrayerLocationPrefs } from "../src/lib/mobile-prayer-prefs";
import { readMobileQuranPrefs, writeMobileQuranPrefs } from "../src/lib/mobile-quran-prefs";
import { requestNotificationPermissions, syncNotificationPermissionRecord } from "../src/lib/notifications";
import { bumpPrayerNotificationSchedule } from "../src/lib/notifications/prayer-schedule-signal";
import { formatPrayerClock } from "../src/lib/prayer/prayer-display";
import { readMobileReminderPrefs, writeMobileReminderPrefs } from "../src/lib/prayer-reminder-storage";
import { getLegalPrivacyUrl, getLegalTermsUrl } from "../src/lib/purchases/expo-extra";
import { TODAY_INTERESTS } from "../src/lib/today-dashboard/dashboard";
import { takePendingEvent } from "../src/lib/journeys/pending-link";
import { startTodayDashboard } from "../src/lib/today-dashboard/dashboard-storage";
import { STARTER_TRANSLATIONS } from "../src/lib/quran/starter-translations";
import { haptic } from "../src/theme/haptics";
import { fixed } from "../src/theme/tokens";
import { useTheme } from "../src/theme/ThemeProvider";

const DONE_KEY = "deennotes.mobile.onboarding.v1";
const ANSWERS_KEY = "deennotes.mobile.onboarding.answers.v1";
const REMINDERS: { id: ReminderPrayer; name: PrayerName }[] = [
  { id: "fajr", name: "Fajr" },
  { id: "dhuhr", name: "Dhuhr" },
  { id: "asr", name: "Asr" },
  { id: "maghrib", name: "Maghrib" },
  { id: "isha", name: "Isha" },
];

const ACCOUNT_POINTS = [
  ["Five AI reflections included", "Turn a few words of yours into a reflection to keep"],
  ["Saved for you", "Open your AI reflections on the web too"],
  ["Private notes stay private", "They are kept on this phone, not in the account"],
] as const;

const INTERESTS = 5;
/** The order the steps are shown in. The numbers stay as they were, because the setup counts use them. */
const FLOW = [0, 1, 2, INTERESTS, 3, 4];

/** Begin, city, translation, what brings you here, reminders, then an optional account. Every one can be left for later. */
export default function OnboardingScreen() {
  const router = useRouter();
  const { c, gutter } = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = usePrayerToday();
  const prayer = data?.ok ? data : null;
  const auth = useMobileSession();
  const [step, setStep] = useState(0);
  const [place, setPlace] = useState<string | null>(null);
  const [translationId, setTranslationId] = useState(20);
  const [reminders, setReminders] = useState<ReadonlySet<ReminderPrayer>>(new Set());
  const [interests, setInterests] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [analyticsAllowed, setAnalyticsAllowed] = useState(false);
  const seen = useRef(new Set<number>());
  const finishing = useRef(false);

  useEffect(() => {
    void hasAnalyticsConsent().then(setAnalyticsAllowed);
    void readMobilePrayerLocationPrefs().then((prefs) => {
      if (isPrayerLocationConfigured(prefs)) {
        setPlace(prefs?.locationMode === "device" ? "your location" : (prefs?.city.trim() || null));
      }
    });
    void readMobileQuranPrefs().then((prefs) => setTranslationId(prefs.translationId ?? 20));
  }, []);

  useEffect(() => {
    if (!analyticsAllowed || step === INTERESTS || seen.current.has(step)) return;
    seen.current.add(step);
    logProductEvent("onboarding_step_view", { step: step + 1 });
  }, [analyticsAllowed, step]);

  function go(next: number) {
    setError("");
    setStep(next);
  }

  /** Opens Today, and on top of it the event link that brought someone here, if there was one. */
  async function leave(then?: "/login?mode=create") {
    const event = await takePendingEvent();
    router.replace("/(tabs)");
    if (event) router.push(event);
    if (then) router.push(then);
  }

  async function finish() {
    if (finishing.current) return;
    finishing.current = true;
    setBusy(true);
    setError("");
    try {
      if (reminders.size) {
        const granted = await requestNotificationPermissions().catch(() => false);
        await syncNotificationPermissionRecord().catch(() => null);
        if (!granted) {
          setReminders(new Set());
          setError(REMINDERS_BLOCKED);
          return;
        }
        const prev = await readMobileReminderPrefs();
        const prayers = { ...prev.prayers };
        for (const row of REMINDERS) prayers[row.id] = reminders.has(row.id);
        await writeMobileReminderPrefs({ ...prev, prayers });
        bumpPrayerNotificationSchedule();
      }
      const picked = STARTER_TRANSLATIONS.find((row) => row.id === translationId);
      const answers: OnboardingAnswersContract = {
        journeyGoals: [...interests],
        preferredQuranEncTranslationKey: picked?.code ?? null,
        reflectionLanguage: picked?.code ?? "en",
        completedAt: new Date().toISOString(),
      };
      await AsyncStorage.setItem(ANSWERS_KEY, JSON.stringify(answers));
      await startTodayDashboard(auth.session?.user.id ?? null, [...interests]);
      await AsyncStorage.setItem(DONE_KEY, "1");
      logProductEvent(place ? "onboarding_completed" : "onboarding_skipped");
      haptic("success");
      // Setup is saved by now, so leaving the account page in any way still opens Today next time.
      if (supabase && auth.ready && !auth.session) setStep(4);
      else await leave();
    } catch {
      setError("Your setup did not save. Please try again.");
    } finally {
      finishing.current = false;
      setBusy(false);
    }
  }

  if (step === 0) return <Launch onBegin={() => { logProductEvent("onboarding_started"); go(1); }} onAccount={() => router.push("/login")} />;

  const count = reminders.size;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top, paddingHorizontal: 10, minHeight: insets.top + 52, flexDirection: "row", alignItems: "center" }}>
        <IconButton icon="back" label="Back" onPress={() => go(FLOW[FLOW.indexOf(step) - 1])} />
        <View style={{ flex: 1, alignItems: "center" }}>
          <ProgressDots step={FLOW.indexOf(step)} of={5} />
        </View>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView key={step} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 24 }}>
        {step === 1 ? (
          <>
            <Text variant="title">Where do you pray?</Text>
            <Text variant="secondary" style={{ marginTop: 10, marginBottom: 18 }}>
              Prayer times and the Qibla depend on it. You can change it whenever you travel.
            </Text>
            <CityPicker onChosen={(chosen) => setPlace(chosen.label)} />
          </>
        ) : step === 2 ? (
          <>
            <Text variant="title">Read in your language</Text>
            <Text variant="secondary" style={{ marginTop: 10, marginBottom: 14 }}>
              The Arabic is always there. Choose the translation beneath it.
            </Text>
            {STARTER_TRANSLATIONS.map((row, index) => (
              <Row
                key={row.id}
                first={index === 0}
                kind="choice"
                title={row.language}
                sub={row.name}
                selected={translationId === row.id}
                onPress={() => {
                  setTranslationId(row.id);
                  haptic("selection");
                  void writeMobileQuranPrefs({ translationId: row.id, translationKey: row.code, ...(row.code ? { language: row.code } : {}) }).catch(() =>
                    setError("That choice did not save. Please try again."),
                  );
                }}
              />
            ))}
          </>
        ) : step === INTERESTS ? (
          <>
            <Text variant="title">What brings you here?</Text>
            <Text variant="secondary" style={{ marginTop: 10, marginBottom: 14 }}>
              Choose any, or none. It only arranges your Today page, stays on this phone, and you can change it whenever you like.
            </Text>
            {TODAY_INTERESTS.map((row, index) => (
              <Row
                key={row.id}
                first={index === 0}
                kind="switch"
                title={row.label}
                sub={row.sub}
                value={interests.has(row.id)}
                onPress={() => {
                  haptic("selection");
                  setInterests((prev) => {
                    const next = new Set(prev);
                    if (!next.delete(row.id)) next.add(row.id);
                    return next;
                  });
                }}
              />
            ))}
          </>
        ) : step === 4 ? (
          <>
            <Text variant="title">Would you like an account?</Text>
            <Text variant="secondary" style={{ marginTop: 10, marginBottom: 14 }}>
              It is free, and you can do it later. The Quran, prayer times and your own notes work without one.
            </Text>
            {ACCOUNT_POINTS.map(([title, sub]) => (
              <View key={title} accessible style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.line }}>
                <Text variant="rowTitle">{title}</Text>
                <Text variant="secondary" style={{ marginTop: 2 }}>{sub}</Text>
              </View>
            ))}
          </>
        ) : (
          <>
            <Text variant="title">Would a reminder help?</Text>
            <Text variant="secondary" style={{ marginTop: 10, marginBottom: 14 }}>
              All of them start off. iPhone asks for permission only if you turn one on.
            </Text>
            {REMINDERS.map((row, index) => {
              const iso = prayer?.timingsIso?.[row.name];
              const at = iso ? Date.parse(iso) : NaN;
              const clock = Number.isFinite(at) ? formatPrayerClock(at, prayer?.timezone) : null;
              return (
                <Row
                  key={row.id}
                  first={index === 0}
                  kind="switch"
                  title={row.name}
                  sub={clock ? `${clock.time}${clock.period ? ` ${clock.period}` : ""} today` : undefined}
                  value={reminders.has(row.id)}
                  onPress={() => {
                    haptic("selection");
                    setError("");
                    setReminders((prev) => {
                      const next = new Set(prev);
                      if (!next.delete(row.id)) next.add(row.id);
                      return next;
                    });
                  }}
                />
              );
            })}
            {!place ? (
              <Text variant="secondary" style={{ marginTop: 14 }}>
                Reminders start once you choose a city.
              </Text>
            ) : null}
          </>
        )}
        {error ? <ErrorNote>{error}</ErrorNote> : null}
      </ScrollView>

      <View style={{ paddingHorizontal: gutter, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 14) }}>
        {step === 1 ? (
          <>
            <Button label={place ? `Continue with ${place}` : "Choose a city"} disabled={!place} onPress={() => go(2)} />
            {place ? null : <Button kind="text" label="Not now" onPress={() => go(2)} />}
          </>
        ) : step === 2 ? (
          <Button label="Continue" onPress={() => go(INTERESTS)} />
        ) : step === INTERESTS ? (
          <Button label={interests.size ? "Continue" : "Skip this"} onPress={() => go(3)} />
        ) : step === 4 ? (
          <>
            <Button label="Create a free account" onPress={() => void leave("/login?mode=create")} />
            <Button kind="text" label="Not now" onPress={() => void leave()} />
          </>
        ) : (
          <Button
            label={count ? `Turn on ${count} ${count > 1 ? "reminders" : "reminder"}` : "Continue without reminders"}
            busy={busy}
            onPress={() => void finish()}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function Launch({ onBegin, onAccount }: { onBegin: () => void; onAccount: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { gutter } = useTheme();
  const open = (url: string) => void Linking.openURL(url).catch(() => {});
  return (
    <View style={{ flex: 1, backgroundColor: fixed.launchBg, paddingHorizontal: Math.max(28, gutter), paddingBottom: Math.max(insets.bottom, 14) + 10, overflow: "hidden" }}>
      <StatusBar style="light" />
      <View style={{ position: "absolute", top: -0.06 * height, left: -0.425 * width }}>
        <GhostMark width={width * 1.85} opacity={0.075} />
      </View>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 34 }}>
        <LaunchMark height={190} />
        <Wordmark />
      </View>
      <Button kind="onEmerald" label="Begin" onPress={onBegin} />
      <Button kind="textOnEmerald" label="I already have an account" onPress={onAccount} />
      <Text variant="small" center style={{ color: fixed.launchShade }}>
        <Text variant="small" accessibilityRole="link" style={{ color: fixed.launchShade, textDecorationLine: "underline" }} onPress={() => open(getLegalTermsUrl())}>
          Terms
        </Text>
        {"  ·  "}
        <Text variant="small" accessibilityRole="link" style={{ color: fixed.launchShade, textDecorationLine: "underline" }} onPress={() => open(getLegalPrivacyUrl())}>
          Privacy
        </Text>
      </Text>
    </View>
  );
}
