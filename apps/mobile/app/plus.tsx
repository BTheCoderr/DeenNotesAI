import { useLocalSearchParams, useRouter } from "expo-router";

import type { PremiumGateReason } from "../src/contracts/premium";
import { PremiumPaywallScreen } from "../src/components/paywall/PremiumPaywallModal";
import { usePremium } from "../src/hooks/usePremium";

const REASONS = new Set<PremiumGateReason>([
  "compose_ai_quota",
  "khutbah_recording",
  "offline_quran_audio",
  "advanced_prayer_reminders",
  "ramadan_planning",
  "reflect_cloud_sync",
  "general",
  "after_onboarding",
  "after_first_generation",
]);

export default function PlusScreen() {
  const router = useRouter();
  const { refreshEntitlements } = usePremium();
  const params = useLocalSearchParams<{ reason?: string }>();
  const reason = REASONS.has(params.reason as PremiumGateReason)
    ? (params.reason as PremiumGateReason)
    : "general";

  return (
    <PremiumPaywallScreen
      reason={reason}
      onOutcome={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/(tabs)");
      }}
      onPurchaseSuccess={refreshEntitlements}
    />
  );
}
