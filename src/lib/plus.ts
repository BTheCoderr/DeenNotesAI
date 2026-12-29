/**
 * What is free and what Plus adds, in the iPhone app's own words
 * (apps/mobile/src/components/paywall/PremiumPaywallModal.tsx).
 * Prices and trials come from the App Store, so they are never written here.
 */
export const FREE_FEATURES = [
  "Reading and listening to the Quran online",
  "Prayer times and the five daily reminders",
  "Every note you write yourself",
  "Five AI reflections with a free account",
] as const;

export const PLUS_FEATURES = [
  "Record khutbahs and keep them on your phone",
  "Save recitation audio and listen offline",
  "AI help beyond the five free uses, within a shared daily limit",
] as const;
