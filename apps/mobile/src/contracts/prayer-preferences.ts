export const PRAYER_REMINDER_PRAYERS = [
  "fajr",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
] as const;

export const PRAYER_SPECIAL_REMINDERS = ["jumuah", "suhoor", "iftar"] as const;

export const REMINDER_OFFSETS_MINUTES = [0, 5, 10, 15, 30] as const;

export const PRAYER_CALCULATION_METHODS = [
  "MWL",
  "ISNA",
  "UmmAlQura",
  "Karachi",
  "Egyptian",
  "Moonsighting",
  "Dubai",
  "Qatar",
  "Turkey",
  "Tehran",
] as const;

export const PRAYER_MADHABS = ["Shafi", "Hanafi"] as const;

/** Coordinates for Providence — used only in tests and explicit picks, never as a silent default. */
export const PRAYER_REFERENCE_PROVIDENCE = {
  city: "Providence",
  region: "Rhode Island",
  country: "United States",
  latitude: 41.824,
  longitude: -71.4128,
} as const;

/** @deprecated Do not default prayer or Qibla to Providence. Use {@link isPrayerLocationConfigured}. */
export const LOCATION_FALLBACK = PRAYER_REFERENCE_PROVIDENCE;
