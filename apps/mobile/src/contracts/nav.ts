import {
  PRIMARY_TAB_CONTRACT,
  SETTINGS_PROFILE_ROUTE as SHARED_SETTINGS_PROFILE_ROUTE,
  type PrimaryTabId,
} from "@shared/navigation";

export type MobileTabId = PrimaryTabId;

export const PRIMARY_TAB_ORDER = PRIMARY_TAB_CONTRACT.map((tab) => ({
  id: tab.id,
  name: tab.mobileRouteName,
  title: tab.label,
  href:
    tab.id === "today"
      ? ("/" as const)
      : (`/${tab.mobileRouteName}` as `/${string}`),
  a11yLabel: tab.a11yLabel,
})) as readonly {
  id: MobileTabId;
  name: string;
  title: string;
  href: `/${string}`;
  a11yLabel: string;
}[];

export const SETTINGS_PROFILE_ROUTE = `/${SHARED_SETTINGS_PROFILE_ROUTE.mobileRouteName}` as const;

/** Stable hrefs for gear + deep links — single place to avoid path drift. */
export const QURAN_PREFERENCES_ROUTE = "/settings/quran" as const;
export const PRAYER_PREFERENCES_ROUTE = "/settings/prayer" as const;
export const WIDGET_PREFERENCES_ROUTE = "/settings/widget" as const;
export const SALAH_PLANNER_ROUTE = "/salah-planner" as const;
export const PRAYER_CALENDAR_ROUTE = "/prayer-calendar" as const;
export const RAMADAN_ROUTE = "/ramadan" as const;
export const QIBLA_ROUTE = "/qibla" as const;
export const LEARNING_MODE_ROUTE = "/settings/learning-mode" as const;
