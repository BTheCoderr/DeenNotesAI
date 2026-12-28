import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { LayoutAnimation, Platform, Pressable, ScrollView, UIManager, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../src/design-system/Button";
import { ProgressDots } from "../src/design-system/Chrome";
import { Mark } from "../src/design-system/Mark";
import { Row, Section } from "../src/design-system/Row";
import { ErrorNote, Ornament } from "../src/design-system/Status";
import { Text } from "../src/design-system/Text";
import {
  ONBOARDING_INTENTIONS,
  ONBOARDING_STEPS,
  type OnboardingAnswersContract,
  type OnboardingIntentionId,
} from "../src/contracts/onboarding";
import { REFLECTION_LANGUAGE_OPTIONS } from "../src/contracts/quran-preferences";
import type { ReflectionLanguageCode } from "../src/contracts/quran-preferences";
import { DEENNOTES_SAFETY_DISCLAIMER } from "../src/contracts/safety-copy";
import { hasAnalyticsConsent, setAnalyticsConsent } from "../src/lib/analytics/analytics-consent";
import { logProductEvent } from "../src/lib/analytics/mobile-product-events";
import { maybeLogRetentionDailyOpen } from "../src/lib/analytics/retention-daily";
import { writeMobileQuranPrefs } from "../src/lib/mobile-quran-prefs";
import { getLegalPrivacyUrl, getLegalTermsUrl } from "../src/lib/purchases/expo-extra";
import { isProductAnalyticsConfigured } from "../src/lib/sentry/mobile";
import { useTheme } from "../src/theme/ThemeProvider";

const DONE_KEY = "deennotes.mobile.onboarding.v1";
const ANSWERS_KEY = "deennotes.mobile.onboarding.answers.v1";

export default function OnboardingScreen() {
  const { c, gutter } = useTheme();
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [intentions, setIntentions] = useState<Set<OnboardingIntentionId>>(new Set());
  const [quranLang, setQuranLang] = useState<ReflectionLanguageCode>("en");
  const [reflectionLang, setReflectionLang] = useState<ReflectionLanguageCode>("en");
  const [analyticsAllowed, setAnalyticsAllowed] = useState(false);
  const [analyticsBusy, setAnalyticsBusy] = useState(false);
  const [analyticsError, setAnalyticsError] = useState(false);
  const seenSteps = useRef(new Set<number>());
  const finishing = useRef(false);
  const [finishError, setFinishError] = useState(false);

  useEffect(() => {
    if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  function go(delta: number) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setStepIndex((i) => Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, i + delta)));
  }

  const step = ONBOARDING_STEPS[stepIndex];

  useEffect(() => {
    void hasAnalyticsConsent().then(setAnalyticsAllowed);
  }, []);

  useEffect(() => {
    if (!analyticsAllowed || seenSteps.current.has(stepIndex)) return;
    seenSteps.current.add(stepIndex);
    logProductEvent("onboarding_step_view", { step: stepIndex + 1 });
  }, [analyticsAllowed, stepIndex]);

  async function toggleAnalytics(value: boolean) {
    setAnalyticsBusy(true);
    setAnalyticsError(false);
    try {
      await setAnalyticsConsent(value);
      setAnalyticsAllowed(value);
      if (value) void maybeLogRetentionDailyOpen();
    } catch {
      setAnalyticsAllowed(false);
      setAnalyticsError(true);
    } finally {
      setAnalyticsBusy(false);
    }
  }

  function toggleIntention(id: OnboardingIntentionId) {
    setIntentions((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function finish(skipped = false) {
    if (finishing.current) return;
    finishing.current = true;
    setFinishError(false);
    try {
      const answers: OnboardingAnswersContract = {
        journeyGoals: [...intentions],
        preferredQuranEncTranslationKey: quranLang,
        reflectionLanguage: reflectionLang,
        completedAt: new Date().toISOString(),
      };
      await AsyncStorage.setItem(ANSWERS_KEY, JSON.stringify(answers));
      await writeMobileQuranPrefs({
        language: reflectionLang,
        translationKey: quranLang,
      });
      await AsyncStorage.setItem(DONE_KEY, "1");
      logProductEvent(skipped ? "onboarding_skipped" : "onboarding_completed");
      router.replace("/(tabs)");
    } catch {
      finishing.current = false;
      setFinishError(true);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "bottom", "left", "right"]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: 40 }}
      >
        <View style={{ marginBottom: 18 }}>
          <Mark height={36} label="Mihrab bookmark" />
        </View>
        <ProgressDots step={stepIndex + 1} of={ONBOARDING_STEPS.length} />
        <Text variant="secondary" style={{ marginTop: 10, marginBottom: 14 }}>
          {stepIndex === 0
            ? "Tap Skip to open Today — we'll save gentle defaults; you can change them in Settings anytime."
            : "You can go Back anytime — nothing here is scored or required."}
        </Text>

        <Text variant="title" accessibilityRole="header">
          {step.title}
        </Text>
        <Text variant="subheading" tone="emerald" style={{ fontStyle: "italic", marginTop: 8 }}>
          {step.emotionalPrompt}
        </Text>
        <Text variant="secondary" style={{ marginTop: 10, marginBottom: 18 }}>
          {step.description}
        </Text>

        {stepIndex === 0 && isProductAnalyticsConfigured() ? (
          <Section title="Optional analytics" top={0}>
            <Text variant="secondary" style={{ marginBottom: 8 }}>
              Help improve onboarding and reliability. No notes, location, account IDs or religious activity details.
              Off by default; change anytime in Privacy.
            </Text>
            <Row
              first
              kind="switch"
              title="Share optional app usage counts"
              value={analyticsAllowed}
              disabled={analyticsBusy}
              onPress={() => void toggleAnalytics(!analyticsAllowed)}
            />
            {analyticsError ? <ErrorNote>Could not save preference. Sharing is off for now.</ErrorNote> : null}
          </Section>
        ) : null}

        {step.id === "intentions" ? (
          <Section title="What feels close?" top={0}>
            {ONBOARDING_INTENTIONS.map((opt, i) => (
              <Row
                key={opt.id}
                first={i === 0}
                kind="choice"
                title={opt.label}
                selected={intentions.has(opt.id)}
                onPress={() => toggleIntention(opt.id)}
              />
            ))}
            <Text variant="secondary" style={{ marginTop: 10 }}>
              Tap what resonates — skipping all is fine.
            </Text>
          </Section>
        ) : null}

        {step.id === "quran_language" ? (
          <Section title="Meaning language" top={0}>
            <Text variant="secondary" style={{ marginBottom: 8 }}>
              Stored locally as a gentle default beside Arabic.
            </Text>
            {REFLECTION_LANGUAGE_OPTIONS.map((opt, i) => (
              <Row
                key={opt.code}
                first={i === 0}
                kind="choice"
                title={opt.label}
                selected={quranLang === opt.code}
                onPress={() => setQuranLang(opt.code)}
              />
            ))}
          </Section>
        ) : null}

        {step.id === "reflection_language" ? (
          <Section title="Reflection language" top={0}>
            <Text variant="secondary" style={{ marginBottom: 8 }}>
              Separate from Qur&apos;an Arabic.
            </Text>
            {REFLECTION_LANGUAGE_OPTIONS.map((opt, i) => (
              <Row
                key={`r-${opt.code}`}
                first={i === 0}
                kind="choice"
                title={opt.label}
                selected={reflectionLang === opt.code}
                onPress={() => setReflectionLang(opt.code)}
              />
            ))}
          </Section>
        ) : null}

        {step.id === "completion" ? (
          <>
            <Ornament />
            <Text variant="subheading">You&apos;re landing on Today first</Text>
            <Text variant="secondary" style={{ marginTop: 8 }}>
              Prayer rhythm shows at the top — Qur&apos;an and reflection stay one tap away when you want them.
            </Text>
            <Text variant="small" style={{ marginTop: 20 }}>
              {DEENNOTES_SAFETY_DISCLAIMER}
            </Text>
          </>
        ) : null}

        {finishError ? <ErrorNote>Could not save your setup. Please try again.</ErrorNote> : null}

        <View style={{ flexDirection: "row", gap: 12, marginTop: 28 }}>
          {stepIndex > 0 ? (
            <Button label="Back" kind="quiet" onPress={() => go(-1)} style={{ flex: 1 }} />
          ) : (
            <Button
              label="Skip"
              kind="quiet"
              onPress={() => void finish(true)}
              hint="Saves sensible language defaults and opens the Today tab."
              style={{ flex: 1 }}
            />
          )}
          {stepIndex < ONBOARDING_STEPS.length - 1 ? (
            <Button label="Continue" onPress={() => go(1)} style={{ flex: 1 }} />
          ) : (
            <Button label="Go to Today" onPress={() => void finish()} style={{ flex: 1 }} />
          )}
        </View>

        <View
          style={{
            marginTop: 32,
            paddingTop: 16,
            borderTopWidth: 1,
            borderTopColor: c.line,
            alignItems: "center",
          }}
        >
          <Text variant="small" center>
            DeenNotes —{" "}
            <Text
              variant="small"
              tone="emerald"
              accessibilityRole="link"
              onPress={() => void Linking.openURL(getLegalTermsUrl()).catch(() => {})}
            >
              Terms
            </Text>{" "}
            ·{" "}
            <Text
              variant="small"
              tone="emerald"
              accessibilityRole="link"
              onPress={() => void Linking.openURL(getLegalPrivacyUrl()).catch(() => {})}
            >
              Privacy
            </Text>
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}