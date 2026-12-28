import { describe, expect, it } from "vitest";

import { liveActivityEligibility, reconcileLiveActivity } from "./live-activity/eligibility";
import { ownerScope, scopedStorageKey } from "./owner-scope";
import { normalizePersonalization, personalizationShortcuts, rememberSetting } from "./personalization/personalization";
import { decideSubscriptionPresentation, recordDismissal } from "./purchases/presentation-policy";
import { developmentDateOverride, developmentSeasonOverride, resolveRamadanSeason } from "./ramadan/season-engine";
import { noteAppOpen, EMPTY_SESSION_MEMORY } from "./retention/sessions";
import { searchSettings } from "./settings-catalog";
import { moveTodaySection, normalizeTodayDashboard, setTodaySectionHidden, visibleTodaySections } from "./today-dashboard/dashboard";
import { toProductMetric, validateProductMetric } from "../../../../src/shared/product-analytics";

const day = (hijriDay: number, fajrMs: number, maghribMs: number) => ({
  hijriDay,
  gregorianDate: `2026-03-${String(hijriDay).padStart(2, "0")}`,
  fajrMs,
  maghribMs,
});

describe("owner scope", () => {
  it("keeps guest and account keys apart", () => {
    expect(ownerScope(null)).toBe("guest");
    expect(scopedStorageKey("deennotes.mobile.today-dashboard.v1", "user-a")).not.toBe(
      scopedStorageKey("deennotes.mobile.today-dashboard.v1", "user-b"),
    );
  });
});

describe("personalization", () => {
  it("keeps at most three recent settings and ignores unknown touches", () => {
    let state = normalizePersonalization(null);
    state = rememberSetting(state, "a");
    state = rememberSetting(state, "b");
    state = rememberSetting(state, "c");
    state = rememberSetting(state, "d");
    expect(state.recentSettings).toEqual(["d", "c", "b"]);
    expect(normalizePersonalization({ version: 1, preferenceTouches: { worshipScore: 9 } }).preferenceTouches).toEqual({});
  });

  it("explains shortcuts without scoring worship", () => {
    const shortcuts = personalizationShortcuts({
      state: { version: 1, enabled: true, recentSettings: [], preferenceTouches: { reciter: 2 } },
      continueReading: { surahId: 2, ayah: 5 },
      unfinishedDraft: false,
    });
    expect(shortcuts[0]?.reason).toContain("reading place");
    expect(shortcuts.some((item) => item.id === "reciter")).toBe(true);
  });
});

describe("today dashboard", () => {
  it("reorders, hides, and restores sections", () => {
    const base = normalizeTodayDashboard(null);
    const moved = moveTodaySection(base, "prayer", 1);
    expect(moved.order[1]).toBe("dailyAyah");
    const hidden = setTodaySectionHidden(moved, "dailyAyah", true);
    expect(visibleTodaySections(hidden)).not.toContain("dailyAyah");
    expect(visibleTodaySections(setTodaySectionHidden(hidden, "dailyAyah", false))).toContain("dailyAyah");
  });
});

describe("ramadan seasons", () => {
  const start = Date.parse("2026-02-18T03:00:00+03:00");
  const days29 = Array.from({ length: 29 }, (_, i) => day(i + 1, start + i * 86400000, start + i * 86400000 + 12 * 3600000));
  const days30 = [...days29, day(30, start + 29 * 86400000, start + 29 * 86400000 + 12 * 3600000)];

  it("uses the calendar length for 29 and 30 day months", () => {
    const shortMonth = resolveRamadanSeason({
      nowMs: start,
      hijriMonth: 9,
      hijriDay: 29,
      hijriYear: 1447,
      ramadanDays: days29,
      todayFajrMs: days29[28].fajrMs,
      todayMaghribMs: days29[28].maghribMs,
      restMode: false,
    });
    const longMonth = resolveRamadanSeason({
      nowMs: start,
      hijriMonth: 9,
      hijriDay: 30,
      hijriYear: 1447,
      ramadanDays: days30,
      todayFajrMs: days30[29].fajrMs,
      todayMaghribMs: days30[29].maghribMs,
      restMode: false,
    });
    expect(shortMonth.ramadanLength).toBe(29);
    expect(longMonth.ramadanLength).toBe(30);
    expect(shortMonth.season).toBe("lastTen");
  });

  it("switches countdown at Fajr and Maghrib", () => {
    const fajr = start;
    const maghrib = start + 12 * 3600000;
    const beforeDawn = resolveRamadanSeason({
      nowMs: fajr - 60_000,
      hijriMonth: 9,
      hijriDay: 3,
      hijriYear: 1447,
      ramadanDays: days29,
      todayFajrMs: fajr,
      todayMaghribMs: maghrib,
      restMode: false,
    });
    const fasting = resolveRamadanSeason({
      nowMs: fajr + 60_000,
      hijriMonth: 9,
      hijriDay: 3,
      hijriYear: 1447,
      ramadanDays: days29,
      todayFajrMs: fajr,
      todayMaghribMs: maghrib,
      restMode: false,
    });
    expect(beforeDawn.countdown?.label).toBe("Until Fajr");
    expect(fasting.countdown?.label).toBe("Until iftar");
  });

  it("stays uncertain without Hijri data and ignores overrides outside development", () => {
    expect(resolveRamadanSeason({
      nowMs: start,
      hijriMonth: null,
      hijriDay: null,
      hijriYear: null,
      ramadanDays: [],
      todayFajrMs: null,
      todayMaghribMs: null,
      restMode: true,
    }).season).toBe("uncertain");
    expect(developmentSeasonOverride(false, "eid")).toBeNull();
    expect(developmentSeasonOverride(true, "eid")).toBe("eid");
    expect(developmentDateOverride(false, 9, 10)).toBeNull();
    expect(developmentDateOverride(true, 9, 10)).toEqual({ hijriMonth: 9, hijriDay: 10 });
    expect(developmentDateOverride(true, 13, 1)).toBeNull();
  });

  it("does not treat a missing schedule as a finished countdown", () => {
    const result = resolveRamadanSeason({
      nowMs: start,
      hijriMonth: 8,
      hijriDay: 20,
      hijriYear: 1447,
      ramadanDays: [],
      todayFajrMs: null,
      todayMaghribMs: null,
      restMode: false,
    });
    expect(result.season).toBe("before");
    expect(result.countdown).toBeNull();
    expect(result.certain).toBe(false);
  });
});

describe("live activities", () => {
  it("rejects expired, distant, duplicate, and unsupported countdowns", () => {
    const now = 1_000_000;
    expect(liveActivityEligibility({ nowMs: now, targetMs: now - 1, enabled: true, supported: true, alreadyActive: false }).ok).toBe(false);
    expect(liveActivityEligibility({ nowMs: now, targetMs: now + 9 * 3600000, enabled: true, supported: true, alreadyActive: false })).toEqual({ ok: false, reason: "too_far" });
    expect(liveActivityEligibility({ nowMs: now, targetMs: now + 3600000, enabled: true, supported: true, alreadyActive: true })).toEqual({ ok: false, reason: "duplicate" });
    expect(liveActivityEligibility({ nowMs: now, targetMs: now + 3600000, enabled: true, supported: false, alreadyActive: false })).toEqual({ ok: false, reason: "unsupported" });
    expect(liveActivityEligibility({ nowMs: now, targetMs: now + 3600000, enabled: true, supported: true, alreadyActive: false }).ok).toBe(true);
  });

  it("ends expired activities and restarts after a location change", () => {
    expect(reconcileLiveActivity({ nowMs: 50, targetMs: 40, locationChanged: false })).toBe("end");
    expect(reconcileLiveActivity({ nowMs: 50, targetMs: 80, locationChanged: true })).toBe("restart");
    expect(reconcileLiveActivity({ nowMs: 50, targetMs: 80, locationChanged: false })).toBe("keep");
  });
});

describe("subscription presentation", () => {
  const context = { reading: false, audio: false, recording: false, prayerOrQibla: false, composing: false, offline: false, purchasesAvailable: true };
  const memory = { meaningfulSessions: 4, lastUnsolicitedAt: null, dismissals: 0, cooldownUntil: null };

  it("never promotes to subscribers or unknown status without an explicit request", () => {
    expect(decideSubscriptionPresentation({ trigger: "settings_membership", entitlement: "premium", explicit: true, nowMs: 1, memory, context }).type).toBe("full");
    expect(decideSubscriptionPresentation({ trigger: "engaged_user_discovery", entitlement: "premium", explicit: false, nowMs: 1, memory, context }).type).toBe("none");
    expect(decideSubscriptionPresentation({ trigger: "engaged_user_discovery", entitlement: "unknown", explicit: false, nowMs: 1, memory, context }).type).toBe("none");
  });

  it("does not interrupt reading and waits for three sessions", () => {
    expect(decideSubscriptionPresentation({ trigger: "offline_audio_requested", entitlement: "free", explicit: true, nowMs: 1, memory, context: { ...context, reading: true } }).type).toBe("sheet");
    expect(decideSubscriptionPresentation({ trigger: "engaged_user_discovery", entitlement: "free", explicit: false, nowMs: 1, memory, context: { ...context, prayerOrQibla: true } }).type).toBe("none");
    expect(decideSubscriptionPresentation({ trigger: "engaged_user_discovery", entitlement: "free", explicit: false, nowMs: 1, memory: { ...memory, meaningfulSessions: 2 }, context }).type).toBe("none");
  });

  it("starts a 30 day cooldown after two dismissals", () => {
    const once = recordDismissal(memory, 1000);
    const twice = recordDismissal(once, 2000);
    expect(twice.cooldownUntil).toBe(2000 + 30 * 24 * 60 * 60 * 1000);
  });
});

describe("settings search and analytics", () => {
  it("finds destinations by alias", () => {
    expect(searchSettings("reciter").some((item) => item.href === "/settings/quran")).toBe(true);
    expect(searchSettings("lock screen").some((item) => item.href === "/settings/notifications")).toBe(true);
  });

  it("accepts generic subscription events and drops private attributes", () => {
    expect(toProductMetric("paywall_viewed", { surah: 2 })).toEqual({ metric: "paywall_viewed" });
    expect(toProductMetric("paywall_trigger", { category: "feature", note: "private" })).toEqual({ metric: "paywall_trigger", dimension: "feature" });
    expect(toProductMetric("paywall_trigger", { category: "quran-history" })).toBeNull();
    expect(validateProductMetric("purchase_cancelled", undefined)).toEqual({ metric: "purchase_cancelled" });
    expect(toProductMetric("quran_listen_start", { surah: 1 })).toBeNull();
  });
});

describe("sessions", () => {
  it("counts a new session only after a quiet gap", () => {
    const first = noteAppOpen(EMPTY_SESSION_MEMORY, 1_000);
    const same = noteAppOpen(first, 1_000 + 60_000);
    const later = noteAppOpen(same, 1_000 + 31 * 60_000);
    expect(first.meaningfulSessions).toBe(1);
    expect(same.meaningfulSessions).toBe(1);
    expect(later.meaningfulSessions).toBe(2);
  });
});
