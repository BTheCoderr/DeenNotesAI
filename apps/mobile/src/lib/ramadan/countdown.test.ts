import { afterEach, describe, expect, it, vi } from "vitest";

import { getRamadanCalendar } from "../../api/prayer";
import { epochFromIso, ramadanDaysFromCalendar } from "./days";
import { resolveRamadanSeason } from "./season-engine";

vi.mock("../sentry/mobile", () => ({ captureAppIssue: () => undefined }));

// Sample clock times for the test, not real prayer times. Hijri dates here are only for the test.
const DAY = 86_400_000;
const FIRST_FAST = Date.UTC(2027, 1, 8);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function apiDay(ms: number, hijri: { day: number; month: number; year: number }) {
  const [y, m, d] = new Date(ms).toISOString().slice(0, 10).split("-");
  const at = (clock: string) => `${y}-${m}-${d}T${clock}:00-05:00`;
  return {
    timings: { Fajr: at("05:30"), Sunrise: at("06:50"), Dhuhr: at("12:00"), Asr: at("14:50"), Maghrib: at("17:10"), Isha: at("18:30") },
    date: {
      readable: `${d} ${MONTHS[Number(m) - 1]} ${y}`,
      gregorian: { date: `${d}-${m}-${y}` },
      hijri: { date: `${String(hijri.day).padStart(2, "0")}-0${hijri.month}-${hijri.year}`, month: { number: hijri.month, en: "" }, year: String(hijri.year) },
    },
    meta: { timezone: "America/New_York" },
  };
}

let asked: string[] = [];
function serve(todayHijri: { day: number; month: number; year: number }) {
  asked = [];
  vi.stubGlobal("fetch", async (raw: string) => {
    const path = new URL(raw).pathname;
    asked.push(path);
    const parts = path.split("/");
    let data: unknown;
    if (parts[2].startsWith("hijriCalendar")) {
      data = Array.from({ length: 30 }, (_, i) => apiDay(FIRST_FAST + i * DAY, { day: i + 1, month: 9, year: Number(parts[3]) }));
    } else if (parts[2].startsWith("calendar")) {
      data = [apiDay(FIRST_FAST, { day: 1, month: 9, year: 1448 })];
    } else {
      const [d, m, y] = parts[3].split("-").map(Number);
      data = apiDay(Date.UTC(y, m - 1, d), todayHijri);
    }
    return { ok: true, json: async () => ({ data }) };
  });
}

async function countdownAt(now: string, query: object = { latitude: 41.8, longitude: -71.4 }) {
  const res = await getRamadanCalendar({ ...query, hijriYear: 1448 });
  if (!res.ok) throw new Error(res.error);
  return resolveRamadanSeason({
    nowMs: Date.parse(now),
    hijriMonth: 8,
    hijriDay: 29,
    hijriYear: 1448,
    ramadanDays: ramadanDaysFromCalendar(res.days),
    ramadanStartMs: epochFromIso(res.eve?.timingsIso?.Maghrib),
    todayFajrMs: null,
    todayMaghribMs: null,
    restMode: false,
  }).countdown;
}

describe("countdown to Ramadan", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ends at Maghrib on the evening before the first fast", async () => {
    serve({ day: 29, month: 8, year: 1448 });
    const live = await countdownAt("2027-02-07T12:00:00-05:00");
    expect(live?.label).toBe("Until Ramadan");
    expect(live?.targetMs).toBe(Date.parse("2027-02-07T17:10:00-05:00"));
    expect(asked).toContain("/v1/timings/07-02-2027");
  });

  it("does the same for a saved city", async () => {
    serve({ day: 29, month: 8, year: 1448 });
    const live = await countdownAt("2027-02-07T12:00:00-05:00", { city: "Providence", country: "United States" });
    expect(live?.targetMs).toBe(Date.parse("2027-02-07T17:10:00-05:00"));
    expect(asked).toContain("/v1/timingsByCity/07-02-2027");
  });

  it("then counts to the first Fajr", async () => {
    serve({ day: 29, month: 8, year: 1448 });
    const live = await countdownAt("2027-02-07T20:00:00-05:00");
    expect(live?.label).toBe("Until the first fast");
    expect(live?.targetMs).toBe(Date.parse("2027-02-08T05:30:00-05:00"));
  });

  it("shows no countdown once the dates it has are past", async () => {
    serve({ day: 29, month: 8, year: 1448 });
    expect(await countdownAt("2027-02-09T12:00:00-05:00")).toBeNull();
  });

  it("looks to the next Hijri year from Dhu al-Qi'dah, not before", async () => {
    serve({ day: 5, month: 11, year: 1448 });
    await getRamadanCalendar({ latitude: 41.8, longitude: -71.4 });
    expect(asked).toContain("/v1/hijriCalendar/1449/9");
    serve({ day: 12, month: 10, year: 1448 });
    await getRamadanCalendar({ latitude: 41.8, longitude: -71.4 });
    expect(asked).toContain("/v1/hijriCalendar/1448/9");
  });
});
