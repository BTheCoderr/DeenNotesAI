import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { AppState, PanResponder, Pressable, View } from "react-native";

import type { PrayerCalendarDayDto, PrayerName } from "../../api/types";
import { usePrayerMonth } from "../../api/hooks/usePrayerMonth";
import { Button, IconButton } from "../../design-system/Button";
import { Row } from "../../design-system/Row";
import { Skeleton } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { SALAH_PLANNER_ROUTE } from "../../contracts/nav";
import { readMobilePrayerLocationPrefs } from "../../lib/mobile-prayer-prefs";
import {
  formatFullGregorian,
  formatMonthHeading,
  localYmd,
  monthGrid,
  msUntilNextLocalMidnight,
  occasionsForDay,
  parseIsoDate,
  shiftMonth,
  toIsoDate,
  weekdayLabels,
} from "../../lib/prayer/calendar-month";
import { formatPrayerClockLabel, formatRelativeMinutes } from "../../lib/prayer/prayer-display";
import { computePrayerSchedule } from "../../lib/prayer/timing-compute";
import { useTheme } from "../../theme/ThemeProvider";

const PRAYERS: PrayerName[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

type Props = {
  plannerUnlocked: boolean;
  onUnlockPlanner: () => void;
};

function dayForIso(days: PrayerCalendarDayDto[] | undefined, iso: string, day: number): PrayerCalendarDayDto | undefined {
  return days?.find((row) => row.gregorianIso === iso) ?? days?.find((row) => row.gregorianDay === day);
}

export function PrayerMonthCalendar({ plannerUnlocked, onUnlockPlanner }: Props) {
  const { c } = useTheme();
  const router = useRouter();
  const [timeZone, setTimeZone] = useState<string | undefined>();
  const [hour12, setHour12] = useState<boolean | undefined>();
  const [now, setNow] = useState(() => Date.now());
  const today = localYmd(timeZone, new Date(now));
  const [cursor, setCursor] = useState(() => ({ year: today.year, month: today.month }));
  const [selectedIso, setSelectedIso] = useState(() => toIsoDate(today.year, today.month, today.day));
  const [browsing, setBrowsing] = useState(false);

  const query = usePrayerMonth({ year: cursor.year, month: cursor.month, enabled: true });

  useEffect(() => {
    void readMobilePrayerLocationPrefs().then((prefs) => {
      if (prefs?.timeZone) setTimeZone(prefs.timeZone);
      if (prefs?.timeFormat === "12") setHour12(true);
      else if (prefs?.timeFormat === "24") setHour12(false);
      else setHour12(undefined);
    });
  }, [query.dataUpdatedAt]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const wait = msUntilNextLocalMidnight(timeZone, new Date());
    const id = setTimeout(() => {
      setNow(Date.now());
      if (!browsing) {
        const next = localYmd(timeZone, new Date());
        setCursor({ year: next.year, month: next.month });
        setSelectedIso(toIsoDate(next.year, next.month, next.day));
      }
      void query.refetch();
    }, wait);
    return () => clearTimeout(id);
  }, [now, timeZone, query, browsing]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      setNow(Date.now());
      void query.refetch();
      if (!browsing) {
        const next = localYmd(timeZone, new Date());
        setCursor({ year: next.year, month: next.month });
        setSelectedIso(toIsoDate(next.year, next.month, next.day));
      }
    });
    return () => sub.remove();
  }, [query, timeZone, browsing]);

  const grid = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor.year, cursor.month]);
  const selected = parseIsoDate(selectedIso) ?? today;
  const selectedDay = dayForIso(query.data?.days, selectedIso, selected.day);
  const isToday =
    selected.year === today.year && selected.month === today.month && selected.day === today.day;
  const schedule = selectedDay
    ? computePrayerSchedule(selectedDay.timings, selectedDay.timingsIso, now)
    : null;

  const upcoming = useMemo(() => {
    const rows: { iso: string; label: string; estimated: boolean }[] = [];
    for (const day of query.data?.days ?? []) {
      const iso = day.gregorianIso;
      if (!iso || iso < toIsoDate(today.year, today.month, today.day)) continue;
      const occasions = occasionsForDay({
        hijriMonth: day.hijriMonthNum,
        hijriDay: day.hijriDay,
        weekday: day.weekday ?? 0,
      }).filter((item) => item.id !== "friday" && item.id !== "ramadan");
      for (const item of occasions) rows.push({ iso, label: item.label, estimated: item.estimated });
    }
    return rows.slice(0, 6);
  }, [query.data?.days, today.year, today.month, today.day]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderRelease: (_, g) => {
          if (g.dx > 40) {
            setBrowsing(true);
            setCursor((prev) => shiftMonth(prev.year, prev.month, -1));
          }
          if (g.dx < -40) {
            setBrowsing(true);
            setCursor((prev) => shiftMonth(prev.year, prev.month, 1));
          }
        },
      }),
    [],
  );

  function goMonth(delta: number) {
    setBrowsing(true);
    setCursor((prev) => shiftMonth(prev.year, prev.month, delta));
  }

  function returnToday() {
    setBrowsing(false);
    const next = localYmd(timeZone, new Date());
    setCursor({ year: next.year, month: next.month });
    setSelectedIso(toIsoDate(next.year, next.month, next.day));
    setNow(Date.now());
  }

  const ramadanSoon = (query.data?.days ?? []).some((day) => day.hijriMonthNum === 8 || day.hijriMonthNum === 9);

  return (
    <View style={{ gap: 16 }}>
      <Text variant="secondary">
        {query.data?.locationLabel ?? "Your selected location"}
        {query.data?.timezone ? ` · ${query.data.timezone}` : ""}
      </Text>

      <View {...pan.panHandlers} style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <IconButton icon="back" label="Previous month" onPress={() => goMonth(-1)} />
          <Text variant="heading" accessibilityRole="header">{formatMonthHeading(cursor.year, cursor.month)}</Text>
          <IconButton icon="next" label="Next month" onPress={() => goMonth(1)} />
        </View>
        <Button kind="text" label="Return to today" onPress={returnToday} />

        <View style={{ flexDirection: "row" }}>
          {weekdayLabels().map((label) => (
            <Text key={label} variant="small" center style={{ flex: 1 }}>{label}</Text>
          ))}
        </View>

        {query.isLoading ? (
          <Skeleton height={240} />
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {grid.map((cell) => {
              const dto = cell.inMonth ? dayForIso(query.data?.days, cell.iso, cell.day) : undefined;
              const isSel = cell.iso === selectedIso;
              const isTod =
                cell.year === today.year && cell.month === today.month && cell.day === today.day;
              const occasions = dto
                ? occasionsForDay({ hijriMonth: dto.hijriMonthNum, hijriDay: dto.hijriDay, weekday: cell.weekday })
                : [];
              return (
                <Pressable
                  key={`${cell.iso}-${cell.inMonth ? "in" : "out"}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${cell.day}${dto?.hijriLabel ? `, ${dto.hijriLabel}` : ""}${isTod ? ", today" : ""}${isSel ? ", selected" : ""}`}
                  onPress={() => {
                    setBrowsing(true);
                    if (!cell.inMonth) setCursor({ year: cell.year, month: cell.month });
                    setSelectedIso(cell.iso);
                  }}
                  style={{
                    width: "14.2857%",
                    minHeight: 58,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: cell.inMonth ? 1 : 0.38,
                    paddingVertical: 6,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isSel ? c.fill : "transparent",
                      borderWidth: isTod ? 1.5 : 0,
                      borderColor: isTod ? c.gold : "transparent",
                    }}
                  >
                    <Text style={{ color: isSel ? c.onFill : isTod ? c.emerald : c.ink, fontWeight: isTod || isSel ? "700" : "500" }}>
                      {cell.day}
                    </Text>
                  </View>
                  <Text variant="small" style={{ fontSize: 10, lineHeight: 12 }}>
                    {dto?.hijriDay ?? ""}
                  </Text>
                  {occasions.length ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.gold, marginTop: 2 }} /> : <View style={{ height: 7 }} />}
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {query.error && !query.data ? (
        <Text variant="secondary">This month could not load. A saved copy will appear here when one is available.</Text>
      ) : null}

      <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.line }}>
        <Text variant="subheading">{formatFullGregorian(selected.year, selected.month, selected.day)}</Text>
        <Text variant="secondary">{selectedDay?.hijriLabel ?? "Hijri date unavailable"}</Text>
        {selectedDay
          ? occasionsForDay({
              hijriMonth: selectedDay.hijriMonthNum,
              hijriDay: selectedDay.hijriDay,
              weekday: selectedDay.weekday ?? selectedIsoWeekday(selectedIso),
            }).map((item) => (
              <Text key={item.id} variant="small" tone="goldText">
                {item.label}{item.estimated ? " · estimated, local moon sighting may differ" : ""}
              </Text>
            ))
          : null}
        {isToday && schedule?.nextPrayer ? (
          <Text variant="secondary" tone="emerald">
            Next · {schedule.nextPrayer} {formatRelativeMinutes(schedule.nextAtEpochMs, now)}
          </Text>
        ) : null}
        {PRAYERS.map((name) => {
          const active = isToday && schedule?.nextPrayer === name;
          return (
            <View key={name} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line }}>
              <Text variant="rowTitle" tone={active ? "emerald" : "ink"}>{name}</Text>
              <Text variant="listTime" tone={active ? "emerald" : "ink"}>
                {formatPrayerClockLabel(selectedDay?.timings[name], selectedDay?.timingsIso?.[name], query.data?.timezone ?? timeZone, hour12)}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={{ gap: 4 }}>
        <Text variant="subheading">This day</Text>
        <Row first title="Salah planner" sub={plannerUnlocked ? "Plan around this day’s prayers" : "Advanced planning stays with Plus"} onPress={() => (plannerUnlocked ? router.push(SALAH_PLANNER_ROUTE) : onUnlockPlanner())} />
        <Row title="Prayer reminders" sub="Review reminder times" onPress={() => router.push("/settings/notifications")} />
        <Row title="Personal intention" sub="Write a note for this day" onPress={() => router.push("/compose/plain_note")} />
        {ramadanSoon ? <Row title="Ramadan preparation" sub="Open the preparation companion" onPress={() => router.push("/ramadan-prep")} /> : null}
      </View>

      {upcoming.length ? (
        <View style={{ gap: 8 }}>
          <Text variant="subheading">Upcoming occasions</Text>
          {upcoming.map((item) => (
            <Text key={`${item.iso}-${item.label}`} variant="secondary">
              {item.label} · {item.iso}{item.estimated ? " · estimated" : ""}
            </Text>
          ))}
        </View>
      ) : (
        <Text variant="small">Occasion dates follow the calculated Hijri calendar and local moon-sighting differences.</Text>
      )}
    </View>
  );
}

function selectedIsoWeekday(iso: string): number {
  const parsed = parseIsoDate(iso);
  if (!parsed) return 0;
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12)).getUTCDay();
}
