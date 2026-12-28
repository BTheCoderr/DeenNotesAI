import type {
  PrayerCalendarDayDto,
  PrayerCalendarPayload,
  PrayerName,
  PrayerTimingsPayload,
  PrayerTodayPayload,
} from "../../api/types";

import { resolvePrayerTimeZone } from "./city-timezone";
import { formatHijriLabel } from "./hijri-label";
import { parseAladhanGregorianDate, parseIsoDate, toIsoDate, weekdayForYmd } from "./calendar-month";
import { formatCityCountryLabel } from "./location-label";
import { friendlyPrayerLocationLabel } from "./friendly-location";
import {
  gregorianDateSegmentDdMmYyyy,
  tomorrowGregorianSegmentDdMmYyyy,
} from "./prayer-location-date";
import { coerceCalculationMethod, CALCULATION_METHOD_OPTIONS } from "./prayer-methods";
import { computePrayerSchedule } from "./timing-compute";

export type PrayerHijriCalendarPayload = {
  ok: true;
  locationLabel: string;
  hijriYear: number;
  hijriMonth: number;
  gregorianMirrorMonth?: number;
  days: PrayerCalendarDayDto[];
};

type AladhanDay = {
  timings: Record<string, string>;
  date: {
    readable?: string;
    hijri?: {
      date?: string;
      month?: { en?: string; number?: string | number };
      year?: string;
      holidays?: string[];
    };
    gregorian?: { date?: string; month?: { number?: number } };
  };
  meta?: {
    timezone?: string;
    method?: { id?: number; name?: string };
    latitude?: number;
    longitude?: number;
  };
};

type AladhanResponse = {
  data?: AladhanDay | AladhanDay[];
  code?: number;
  status?: string;
};

export function normalizeTimings(raw: Record<string, string>): Record<PrayerName, string> {
  const pick = (keys: string[]): string => {
    for (const k of keys) {
      const v = raw[k];
      if (typeof v === "string" && v.trim()) return v.trim();
    }
    return "—";
  };
  return {
    Fajr: pick(["Fajr"]),
    Sunrise: pick(["Sunrise"]),
    Dhuhr: pick(["Dhuhr", "Zuhr"]),
    Asr: pick(["Asr"]),
    Maghrib: pick(["Maghrib"]),
    Isha: pick(["Isha", "Isha'a"]),
  };
}

export function splitTimingsIso(raw: Record<string, string>): {
  timings: Record<PrayerName, string>;
  timingsIso: Partial<Record<PrayerName, string>>;
} {
  const NAMES: PrayerName[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const base = normalizeTimings(raw);
  const iso: Partial<Record<PrayerName, string>> = {};
  for (const n of NAMES) {
    const v =
      typeof raw[n] === "string"
        ? raw[n]
        : n === "Isha" && typeof raw["Isha'a"] === "string"
          ? raw["Isha'a"]
          : "";
    if (v.includes("T")) {
      const s = v.trim();
      iso[n] = s;
      const m = s.match(/T(\d{2}:\d{2})/);
      if (m?.[1]) base[n] = m[1];
    }
  }
  return { timings: base, timingsIso: iso };
}

function prayerCalendarSegments(opts: {
  timeZone?: string;
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  preferDevice?: boolean;
  at?: Date;
}) {
  const tz = resolvePrayerTimeZone({
    storedTimeZone: opts.timeZone,
    city: opts.city,
    country: opts.country,
    latitude: opts.latitude,
    longitude: opts.longitude,
    preferDevice: opts.preferDevice,
  });
  const at = opts.at ?? new Date();
  return {
    tz,
    today: gregorianDateSegmentDdMmYyyy(tz, at),
    tomorrow: tomorrowGregorianSegmentDdMmYyyy(tz, at),
  };
}

function hijriPieces(day: AladhanDay) {
  const h = day.date?.hijri;
  if (!h?.date) {
    return {
      hijriLabel: "—",
      hijriMonthName: undefined as string | undefined,
      hijriDay: undefined as string | undefined,
      hijriMonthNum: undefined as number | undefined,
      hijriYear: undefined as string | undefined,
    };
  }
  const moName = typeof h.month?.en === "string" ? h.month.en : "";
  const moNumRaw = h.month?.number;
  const moNum =
    typeof moNumRaw === "number"
      ? moNumRaw
      : typeof moNumRaw === "string"
        ? Number(moNumRaw)
        : undefined;
  const yr = typeof h.year === "string" ? h.year : "";
  return {
    hijriLabel: formatHijriLabel(h.date, moName, yr),
    hijriMonthName: moName || undefined,
    hijriDay: h.date.split("-")[0],
    hijriMonthNum: Number.isFinite(moNum) ? moNum : undefined,
    hijriYear: yr || undefined,
  };
}

function methodLabel(reqId: number, day: AladhanDay): string {
  const fromApi = day.meta?.method?.name?.trim();
  if (fromApi) return fromApi;
  const t = CALCULATION_METHOD_OPTIONS.find((m) => m.id === reqId);
  return t?.label ?? `Method ${reqId}`;
}

async function fetchJson(url: URL): Promise<AladhanResponse | null> {
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;
  try {
    return (await res.json()) as AladhanResponse;
  } catch {
    return null;
  }
}

function aladhanQueryBase(method: number, school: 0 | 1) {
  const m = coerceCalculationMethod(method);
  const q = new URLSearchParams();
  q.set("method", String(m));
  q.set("school", String(school));
  q.set("iso8601", "true");
  if (m === 15) q.set("shafaq", "general");
  return q;
}

function singleDay(day: unknown): AladhanDay | null {
  return day && typeof day === "object" && "timings" in (day as AladhanDay)
    ? (day as AladhanDay)
    : null;
}

export function mapDayToDto(day: AladhanDay): PrayerCalendarDayDto {
  const { timings, timingsIso } = splitTimingsIso(day.timings);
  const hj = hijriPieces(day);
  const gregorian = parseAladhanGregorianDate(day.date?.gregorian?.date);
  return {
    gregorianReadable: day.date?.readable ?? "—",
    gregorianIso: gregorian ? toIsoDate(gregorian.year, gregorian.month, gregorian.day) : undefined,
    gregorianDay: gregorian?.day,
    weekday: gregorian ? weekdayForYmd(gregorian.year, gregorian.month, gregorian.day) : undefined,
    hijriLabel: hj.hijriLabel,
    hijriMonthNum: hj.hijriMonthNum,
    hijriDay: hj.hijriDay ? Number(hj.hijriDay) : undefined,
    hijriYear: hj.hijriYear,
    timings,
    timingsIso: Object.keys(timingsIso).length ? timingsIso : undefined,
    hijriHolidays: Array.isArray(day.date?.hijri?.holidays)
      ? day.date!.hijri!.holidays!.filter((x) => typeof x === "string")
      : undefined,
  };
}

function buildTimingsPayload(
  day: AladhanDay,
  locationLabel: string,
  requestedMethod: number,
  school: 0 | 1,
): Omit<PrayerTimingsPayload, "ok"> {
  const { timings, timingsIso } = splitTimingsIso(day.timings);
  const hj = hijriPieces(day);
  const tz =
    typeof day.meta?.timezone === "string" && day.meta.timezone.trim()
      ? day.meta.timezone.trim()
      : undefined;
  return {
    locationLabel,
    gregorianDateReadable:
      day.date?.readable ??
      gregorianDateSegmentDdMmYyyy(
        safeTz(day) ?? resolvePrayerTimeZone({}),
        new Date(),
      ),
    hijriLabel: hj.hijriLabel,
    hijriMonthName: hj.hijriMonthName,
    hijriDay: hj.hijriDay,
    hijriMonthNum: hj.hijriMonthNum,
    hijriYear: hj.hijriYear,
    timezone: tz,
    methodLabel: methodLabel(requestedMethod, day),
    schoolLabel: school === 1 ? "Hanafi" : "Shafi (standard)",
    timings,
    timingsIso: Object.keys(timingsIso).length ? timingsIso : undefined,
  };
}

function safeTz(day: AladhanDay): string | undefined {
  const t = day.meta?.timezone?.trim();
  return t ? t : undefined;
}

async function fetchTimingsByCityDay(
  segment: string,
  q: URLSearchParams,
): Promise<AladhanDay | null> {
  const url = new URL(`https://api.aladhan.com/v1/timingsByCity/${segment}`);
  url.search = q.toString();
  const j = await fetchJson(url);
  return singleDay(j?.data);
}

async function fetchTimingsByCoordsDay(
  segment: string,
  q: URLSearchParams,
): Promise<AladhanDay | null> {
  const url = new URL(`https://api.aladhan.com/v1/timings/${segment}`);
  url.search = q.toString();
  const j = await fetchJson(url);
  return singleDay(j?.data);
}

export async function fetchTodayByCity(opts: {
  city: string;
  country: string;
  method: number;
  school: 0 | 1;
  adjustment?: number;
  timeZone?: string;
}): Promise<PrayerTodayPayload | null> {
  const q = aladhanQueryBase(opts.method, opts.school);
  q.set("city", opts.city.trim());
  q.set("country", opts.country.trim());
  if (opts.adjustment != null && opts.adjustment !== 0 && Number.isFinite(opts.adjustment)) {
    q.set("adjustment", String(Math.trunc(opts.adjustment)));
  }
  const cal = prayerCalendarSegments({
    timeZone: opts.timeZone,
    city: opts.city,
    country: opts.country,
  });
  let segment = cal.today;
  let day = await fetchTimingsByCityDay(segment, q);
  if (!day) return null;
  const apiTz = safeTz(day);
  if (apiTz && apiTz !== cal.tz) {
    const seg2 = gregorianDateSegmentDdMmYyyy(apiTz);
    if (seg2 !== segment) {
      segment = seg2;
      day = (await fetchTimingsByCityDay(segment, q)) ?? day;
    }
  }

  const loc = formatCityCountryLabel(opts.city, opts.country);
  const payload = buildTimingsPayload(day, loc, coerceCalculationMethod(opts.method), opts.school);

  let tomorrowFajrIso: string | null = null;
  const qTom = new URLSearchParams(q);
  const tomorrowSeg = apiTz
    ? tomorrowGregorianSegmentDdMmYyyy(apiTz)
    : cal.tomorrow;
  const urlTom = new URL(`https://api.aladhan.com/v1/timingsByCity/${tomorrowSeg}`);
  urlTom.search = qTom.toString();
  const jTom = await fetchJson(urlTom);
  const tomorrow = singleDay(jTom?.data);
  if (tomorrow) {
    const { timingsIso } = splitTimingsIso(tomorrow.timings);
    tomorrowFajrIso = timingsIso.Fajr ?? null;
  }

  const now = Date.now();
  const schedule = computePrayerSchedule(
    payload.timings,
    payload.timingsIso,
    now,
    tomorrowFajrIso,
  );

  const isRamadan = payload.hijriMonthNum === 9;
  const ramadanDay = isRamadan ? Number(payload.hijriDay) : null;

  return {
    ok: true,
    ...payload,
    schedule,
    isRamadanDay: isRamadan,
    ramadanDay: Number.isFinite(ramadanDay as number) ? (ramadanDay as number) : null,
  };
}

export async function fetchTodayByCoords(opts: {
  latitude: number;
  longitude: number;
  method: number;
  school: 0 | 1;
  adjustment?: number;
  timeZone?: string;
}): Promise<PrayerTodayPayload | null> {
  const method = coerceCalculationMethod(opts.method);
  const cal = prayerCalendarSegments({
    timeZone: opts.timeZone,
    latitude: opts.latitude,
    longitude: opts.longitude,
    preferDevice: true,
  });
  const q = aladhanQueryBase(method, opts.school);
  q.set("latitude", String(opts.latitude));
  q.set("longitude", String(opts.longitude));
  if (opts.adjustment != null && opts.adjustment !== 0 && Number.isFinite(opts.adjustment)) {
    q.set("adjustment", String(Math.trunc(opts.adjustment)));
  }

  let segment = cal.today;
  let day = await fetchTimingsByCoordsDay(segment, q);
  if (!day) return null;
  const apiTz = safeTz(day);
  if (apiTz && apiTz !== cal.tz) {
    const seg2 = gregorianDateSegmentDdMmYyyy(apiTz);
    if (seg2 !== segment) {
      segment = seg2;
      day = (await fetchTimingsByCoordsDay(segment, q)) ?? day;
    }
  }

  const payload = buildTimingsPayload(
    day,
    friendlyPrayerLocationLabel({ fallback: "Your selected location" }),
    method,
    opts.school,
  );

  const tomorrowSeg = apiTz
    ? tomorrowGregorianSegmentDdMmYyyy(apiTz)
    : cal.tomorrow;
  const urlTom = new URL(`https://api.aladhan.com/v1/timings/${tomorrowSeg}`);
  urlTom.search = q.toString();
  const jTom = await fetchJson(urlTom);
  const tomorrow = singleDay(jTom?.data);
  let tomorrowFajrIso: string | null = null;
  if (tomorrow) {
    const { timingsIso } = splitTimingsIso(tomorrow.timings);
    tomorrowFajrIso = timingsIso.Fajr ?? null;
  }

  const now = Date.now();
  const schedule = computePrayerSchedule(
    payload.timings,
    payload.timingsIso,
    now,
    tomorrowFajrIso,
  );

  const isRamadan = payload.hijriMonthNum === 9;

  return {
    ok: true,
    ...payload,
    schedule,
    isRamadanDay: isRamadan,
    ramadanDay:
      isRamadan && payload.hijriDay ? Number(payload.hijriDay) : null,
  };
}

export async function fetchGregorianCalendarByCity(opts: {
  city: string;
  country: string;
  year: number;
  month: number;
  method: number;
  school: 0 | 1;
  adjustment?: number;
}): Promise<PrayerCalendarPayload | null> {
  const method = coerceCalculationMethod(opts.method);
  const url = new URL(
    `https://api.aladhan.com/v1/calendarByCity/${opts.year}/${opts.month}`,
  );
  const q = aladhanQueryBase(method, opts.school);
  q.set("city", opts.city.trim());
  q.set("country", opts.country.trim());
  if (opts.adjustment != null && Number.isFinite(opts.adjustment)) {
    q.set("adjustment", String(opts.adjustment));
  }
  url.search = q.toString();
  const j = await fetchJson(url);
  if (!Array.isArray(j?.data)) return null;
  const first = singleDay(j.data[0]);
  const timezone = first ? safeTz(first) : undefined;
  return {
    ok: true,
    locationLabel: formatCityCountryLabel(opts.city, opts.country),
    year: opts.year,
    month: opts.month,
    timezone,
    days: j!.data!.map((d) => mapDayToDto(d as AladhanDay)),
  };
}

export async function fetchGregorianCalendarByCoords(opts: {
  latitude: number;
  longitude: number;
  year: number;
  month: number;
  method: number;
  school: 0 | 1;
  adjustment?: number;
}): Promise<PrayerCalendarPayload | null> {
  const method = coerceCalculationMethod(opts.method);
  const url = new URL(`https://api.aladhan.com/v1/calendar/${opts.year}/${opts.month}`);
  const q = aladhanQueryBase(method, opts.school);
  q.set("latitude", String(opts.latitude));
  q.set("longitude", String(opts.longitude));
  if (opts.adjustment != null && Number.isFinite(opts.adjustment)) {
    q.set("adjustment", String(opts.adjustment));
  }
  url.search = q.toString();
  const j = await fetchJson(url);
  if (!Array.isArray(j?.data)) return null;
  const first = singleDay(j.data[0]);
  return {
    ok: true,
    locationLabel: friendlyPrayerLocationLabel({ fallback: "Your selected location" }),
    year: opts.year,
    month: opts.month,
    timezone: first ? safeTz(first) : undefined,
    days: j!.data!.map((d) => mapDayToDto(d as AladhanDay)),
  };
}

export async function fetchHijriCalendarByCity(opts: {
  city: string;
  country: string;
  hijriYear: number;
  hijriMonth: number;
  method: number;
  school: 0 | 1;
  adjustment?: number;
}): Promise<PrayerHijriCalendarPayload | null> {
  const method = coerceCalculationMethod(opts.method);
  const url = new URL(
    `https://api.aladhan.com/v1/hijriCalendarByCity/${opts.hijriYear}/${opts.hijriMonth}`,
  );
  const q = aladhanQueryBase(method, opts.school);
  q.set("city", opts.city.trim());
  q.set("country", opts.country.trim());
  if (opts.adjustment != null && Number.isFinite(opts.adjustment)) {
    q.set("adjustment", String(opts.adjustment));
  }
  url.search = q.toString();
  const j = await fetchJson(url);
  if (!Array.isArray(j?.data)) return null;
  const first = singleDay(j.data[0]);
  const greg = first?.date?.gregorian;
  const gMo = greg?.month?.number;
  return {
    ok: true,
    locationLabel: formatCityCountryLabel(opts.city, opts.country),
    hijriYear: opts.hijriYear,
    hijriMonth: opts.hijriMonth,
    gregorianMirrorMonth:
      typeof gMo === "number" && Number.isFinite(gMo) ? gMo : undefined,
    days: j!.data!.map((d) => mapDayToDto(d as AladhanDay)),
  };
}

export async function fetchHijriCalendarByCoords(opts: {
  latitude: number;
  longitude: number;
  hijriYear: number;
  hijriMonth: number;
  method: number;
  school: 0 | 1;
  adjustment?: number;
}): Promise<PrayerHijriCalendarPayload | null> {
  const method = coerceCalculationMethod(opts.method);
  const url = new URL(
    `https://api.aladhan.com/v1/hijriCalendar/${opts.hijriYear}/${opts.hijriMonth}`,
  );
  const q = aladhanQueryBase(method, opts.school);
  q.set("latitude", String(opts.latitude));
  q.set("longitude", String(opts.longitude));
  if (opts.adjustment != null && Number.isFinite(opts.adjustment)) {
    q.set("adjustment", String(opts.adjustment));
  }
  url.search = q.toString();
  const j = await fetchJson(url);
  if (!Array.isArray(j?.data)) return null;
  return {
    ok: true,
    locationLabel: friendlyPrayerLocationLabel({ fallback: "Your selected location" }),
    hijriYear: opts.hijriYear,
    hijriMonth: opts.hijriMonth,
    days: j!.data!.map((d) => mapDayToDto(d as AladhanDay)),
  };
}

type RamadanWindowBase = {
  hijriYear: number;
  method: number;
  school: 0 | 1;
  adjustment?: number;
};

type RamadanWindowOpts = RamadanWindowBase &
  ({ city: string; country: string } | { latitude: number; longitude: number });

async function fetchDayBefore(
  day: PrayerCalendarDayDto | undefined,
  opts: RamadanWindowOpts,
): Promise<PrayerCalendarDayDto | null> {
  const ymd = parseIsoDate(day?.gregorianIso ?? "");
  if (!ymd) return null;
  const segment = gregorianDateSegmentDdMmYyyy(
    "UTC",
    new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day - 1, 12)),
  );
  const q = aladhanQueryBase(opts.method, opts.school);
  if (opts.adjustment != null && Number.isFinite(opts.adjustment)) {
    q.set("adjustment", String(opts.adjustment));
  }
  let raw: AladhanDay | null;
  if ("latitude" in opts) {
    q.set("latitude", String(opts.latitude));
    q.set("longitude", String(opts.longitude));
    raw = await fetchTimingsByCoordsDay(segment, q);
  } else {
    q.set("city", opts.city.trim());
    q.set("country", opts.country.trim());
    raw = await fetchTimingsByCityDay(segment, q);
  }
  return raw ? mapDayToDto(raw) : null;
}

export async function fetchRamadanGregorianWindow(
  opts: RamadanWindowOpts,
): Promise<{
  calendar: PrayerCalendarPayload | null;
  hijriRamadan: PrayerHijriCalendarPayload | null;
  /** The day before the first fast. Ramadan begins at its Maghrib. */
  eve: PrayerCalendarDayDto | null;
}> {
  const adj = opts.adjustment;
  const hijriRamadan =
    "latitude" in opts
      ? await fetchHijriCalendarByCoords({
          latitude: opts.latitude,
          longitude: opts.longitude,
          hijriYear: opts.hijriYear,
          hijriMonth: 9,
          method: opts.method,
          school: opts.school,
          adjustment: adj,
        })
      : await fetchHijriCalendarByCity({
          city: opts.city,
          country: opts.country,
          hijriYear: opts.hijriYear,
          hijriMonth: 9,
          method: opts.method,
          school: opts.school,
          adjustment: adj,
        });
  if (!hijriRamadan?.days.length) {
    return { calendar: null, hijriRamadan, eve: null };
  }
  const mid = parseIsoDate(hijriRamadan.days[Math.floor(hijriRamadan.days.length / 2)].gregorianIso ?? "");
  const eve = await fetchDayBefore(hijriRamadan.days.find((d) => d.hijriDay === 1), opts).catch(() => null);
  if (!mid) return { calendar: null, hijriRamadan, eve };
  const { year, month } = mid;
  const calendar =
    "latitude" in opts
      ? await fetchGregorianCalendarByCoords({
          latitude: opts.latitude,
          longitude: opts.longitude,
          year,
          month,
          method: opts.method,
          school: opts.school,
          adjustment: adj,
        })
      : await fetchGregorianCalendarByCity({
          city: opts.city,
          country: opts.country,
          year,
          month,
          method: opts.method,
          school: opts.school,
          adjustment: adj,
        });
  return { calendar, hijriRamadan, eve };
}
