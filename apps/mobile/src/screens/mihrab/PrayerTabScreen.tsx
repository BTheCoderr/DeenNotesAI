import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { usePrayerMonth } from "../../api/hooks/usePrayerMonth";
import { usePrayerToday } from "../../api/hooks/usePrayerToday";
import type { PrayerName } from "../../api/types";
import { CityPicker } from "../../components/prayer/CityPicker";
import { setRestPaused, useRestMode } from "../../components/RestMode";
import { PRAYER_CALENDAR_ROUTE, QIBLA_ROUTE, RAMADAN_ROUTE, SALAH_PLANNER_ROUTE, SETTINGS_PROFILE_ROUTE } from "../../contracts/nav";
import { Button, IconButton } from "../../design-system/Button";
import { Icon } from "../../design-system/Icon";
import { PrayerArch, PrayerRow } from "../../design-system/Prayer";
import { Row, Section } from "../../design-system/Row";
import { Sheet } from "../../design-system/Sheet";
import { ErrorNote, Skeleton, StateMessage } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { usePrayerReminders, type ReminderPrayer } from "../../hooks/usePrayerReminders";
import { readMobilePrayerLocationPrefs } from "../../lib/mobile-prayer-prefs";
import { dayKeyAt, needsFreshDay, PRAYER_ROWS, prayerRowState, sameClockAsPhone, shiftDay, withLiveSchedule } from "../../lib/prayer/live-day";
import { prayerArchEpochs } from "../../lib/prayer/prayer-arch-times";
import { formatPrayerClock, formatPrayerClockLabel, formatRelativeMinutes } from "../../lib/prayer/prayer-display";
import { setActivityFlag } from "../../lib/purchases/activity-flags";
import { bearingToKaaba } from "../../lib/qibla";
import { readQiblaPlace } from "../../lib/qibla-place";
import { readSalahPlannerCompletionSummary } from "../../lib/salah-planner-storage";
import { useTheme } from "../../theme/ThemeProvider";

const FURTHEST_BACK = -7;
const FURTHEST_AHEAD = 30;

function dayTitle(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}

export function PrayerTabScreen() {
  const router = useRouter();
  const { c, gutter } = useTheme();
  const rest = useRestMode();
  const { data, isLoading, refetch, isRefetching } = usePrayerToday();
  const reminders = usePrayerReminders();
  const { reload: reloadReminders } = reminders;
  const [now, setNow] = useState(Date.now);
  const [offset, setOffset] = useState(0);
  const [cityOpen, setCityOpen] = useState(false);
  const [hour12, setHour12] = useState<boolean | undefined>();
  const [school, setSchool] = useState<0 | 1>(0);
  const [bearing, setBearing] = useState<number | null>(null);
  const [plan, setPlan] = useState({ done: 0, total: 0 });

  const loadPrefs = useCallback(() => {
    void readMobilePrayerLocationPrefs().then((prefs) => {
      setHour12(prefs?.timeFormat === "12" ? true : prefs?.timeFormat === "24" ? false : undefined);
      setSchool(prefs?.school === 1 ? 1 : 0);
    });
    void readQiblaPlace()
      .then(({ place }) => setBearing(place ? Math.round(bearingToKaaba(place.latitude, place.longitude)) : null))
      .catch(() => setBearing(null));
  }, []);

  useFocusEffect(
    useCallback(() => {
      setActivityFlag("prayerOrQibla", true);
      setNow(Date.now());
      loadPrefs();
      void reloadReminders();
      void readSalahPlannerCompletionSummary().then(setPlan).catch(() => {});
      const id = setInterval(() => setNow(Date.now()), 15_000);
      return () => {
        clearInterval(id);
        setActivityFlag("prayerOrQibla", false);
      };
    }, [loadPrefs, reloadReminders]),
  );

  const loaded = data?.ok ? data : null;
  const today = loaded ? withLiveSchedule(loaded, now) : null;
  const zone = today?.timezone;
  const todayKey = dayKeyAt(now, zone);
  const key = shiftDay(todayKey, offset);
  const [year, month] = key.split("-").map(Number) as [number, number, number];
  // Also saves the month on the phone, so the times survive without a connection.
  const monthQ = usePrayerMonth({ year, month, enabled: Boolean(today) });
  const other = offset ? monthQ.data?.days.find((row) => row.gregorianIso === key) : null;
  const shown = offset ? other : today;

  // Ask again after midnight, and after Isha when tomorrow's Fajr is not known yet.
  const stale = loaded ? needsFreshDay(loaded, now) : false;
  useEffect(() => {
    if (stale) void refetch();
  }, [refetch, stale, todayKey]);

  function changed() {
    setOffset(0);
    loadPrefs();
  }

  const cityChosen = () => {
    setCityOpen(false);
    changed();
  };

  const citySheet = (
    <Sheet open={cityOpen} title="Your city" onClose={() => setCityOpen(false)}>
        <CityPicker onChosen={cityChosen} />
      </Sheet>
  );

  if (data && !data.ok && data.code === "NO_LOCATION") {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 40 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginRight: -10 }}>
            <Text variant="title">Prayer</Text>
            <IconButton icon="gear" label="Settings" onPress={() => router.push(SETTINGS_PROFILE_ROUTE)} />
          </View>
          <Text variant="secondary" style={{ marginTop: 12, marginBottom: 20 }}>
            Choose a city first. We never guess where you are.
          </Text>
          <CityPicker onChosen={cityChosen} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const next = today ? { name: today.schedule.nextPrayer, at: today.schedule.nextAtEpochMs } : null;
  const nextClock = formatPrayerClock(next?.at, zone, hour12);
  const tomorrow = next?.at != null && dayKeyAt(next.at, zone) !== todayKey;
  const relative = next?.at != null ? `${formatRelativeMinutes(next.at, now)}${tomorrow ? "\ntomorrow" : ""}` : "";
  const arch = today ? prayerArchEpochs(today) : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={c.emerald} />}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginRight: -10, minHeight: 52 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={today ? `${today.locationLabel}. Change city` : "Change city"}
            onPress={() => setCityOpen(true)}
            style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, flexShrink: 1 }}
          >
            <Icon name="pin" size={19} color={c.emerald} />
            <Text tone="emerald" numberOfLines={1} style={{ fontWeight: "600", flexShrink: 1 }}>
              {today?.locationLabel.split(",")[0] ?? "Your city"}
            </Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          <IconButton icon="compass" label="Qibla" onPress={() => router.push(QIBLA_ROUTE)} />
          <IconButton icon="gear" label="Settings" onPress={() => router.push(SETTINGS_PROFILE_ROUTE)} />
        </View>

        {!today ? (
          isLoading ? (
            <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading prayer times" style={{ gap: 18, paddingTop: 12 }}>
              <Skeleton height={280} />
              <Skeleton height={300} />
            </View>
          ) : (
            <StateMessage title="Prayer times did not load" body="Check your connection. Your city and reminders are still saved." action={isRefetching ? "Trying…" : "Try again"} onAction={() => void refetch()} />
          )
        ) : (
          <>
            {rest.paused ? (
              <View style={{ alignItems: "center", paddingTop: 34, paddingBottom: 26, paddingHorizontal: 10 }}>
                <Text variant="title" center>
                  Rest mode is on
                </Text>
                <Text variant="secondary" center style={{ marginTop: 10, marginBottom: 18 }}>
                  Your salah plan is paused on this phone. Prayer times and reminders stay the same.
                </Text>
                <Button kind="quiet" label="Turn off rest mode" disabled={rest.busy} onPress={() => setRestPaused(false)} style={{ alignSelf: "stretch" }} />
              </View>
            ) : arch.length === 5 && next?.at != null ? (
              <PrayerArch times={arch} now={now} name={next.name} time={nextClock.time} period={nextClock.period} relative={relative} />
            ) : null}

            {sameClockAsPhone(now, zone) ? null : (
              <Text variant="small" center style={{ marginTop: 6 }}>
                Your phone is on a different clock from {today.locationLabel.split(",")[0]}. If you have travelled, change the city above.
              </Text>
            )}

            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, marginBottom: 4, marginHorizontal: -10 }}>
              <IconButton icon="back" iconSize={20} label="Previous day" disabled={offset <= FURTHEST_BACK} onPress={() => setOffset((n) => n - 1)} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${offset ? dayTitle(key) : "Today"}, ${shown?.hijriLabel ?? ""}`}
                accessibilityHint={offset ? "Returns to today" : undefined}
                onPress={() => setOffset(0)}
                style={{ alignItems: "center", minHeight: 44, flexShrink: 1 }}
              >
                <Text variant="subheading">{offset ? dayTitle(key) : "Today"}</Text>
                <Text variant="small">{shown?.hijriLabel ?? " "}</Text>
              </Pressable>
              <IconButton icon="next" iconSize={20} label="Next day" disabled={offset >= FURTHEST_AHEAD} onPress={() => setOffset((n) => n + 1)} />
            </View>

            {shown ? (
              PRAYER_ROWS.map((name) => {
                const iso = shown.timingsIso?.[name];
                const at = iso ? Date.parse(iso) : NaN;
                const bell = name === "Sunrise" ? null : (name.toLowerCase() as ReminderPrayer);
                return (
                  <PrayerRow
                    key={name}
                    name={name}
                    time={formatPrayerClockLabel(shown.timings[name as PrayerName], iso, zone, hour12)}
                    state={prayerRowState(name, Number.isFinite(at) ? at : null, now, rest.paused ? null : next)}
                    reminder={bell ? { on: Boolean(reminders.prefs?.prayers[bell]), onToggle: () => void reminders.toggle(bell) } : undefined}
                  />
                );
              })
            ) : monthQ.isError ? (
              <ErrorNote>That day needs a connection. Today’s times are still here.</ErrorNote>
            ) : (
              <Skeleton height={324} />
            )}
            {reminders.message ? <ErrorNote>{reminders.message}</ErrorNote> : null}

            <Section>
              <Row first leading={<Icon name="compass" color={c.goldText} />} title="Qibla" sub={bearing == null ? "Which way to face" : `${bearing}° from true north`} onPress={() => router.push(QIBLA_ROUTE)} />
              <Row
                leading={<Icon name="list" color={c.goldText} />}
                title="Salah planner"
                sub={rest.paused ? "Paused" : plan.total ? `${plan.total - plan.done} left today` : "Small plans around each prayer"}
                onPress={() => router.push(SALAH_PLANNER_ROUTE)}
              />
              <Row leading={<Icon name="today" color={c.goldText} />} title="Calendar" sub="The month, with Hijri dates" onPress={() => router.push(PRAYER_CALENDAR_ROUTE)} />
              <Row leading={<Icon name="prayer" color={c.goldText} />} title="Ramadan" sub={today.isRamadanDay && today.ramadanDay ? `Day ${today.ramadanDay}` : "Prepare, and see when it is expected"} onPress={() => router.push(RAMADAN_ROUTE)} />
              <Row kind="switch" title="Rest mode" sub="Pauses your salah plan. Times and reminders stay the same." value={rest.paused} disabled={!rest.ready || rest.busy} onPress={() => setRestPaused(!rest.paused)} />
            </Section>
            <Text variant="small" style={{ marginTop: 14 }}>
              {[today.methodLabel, `${school === 1 ? "Hanafi" : "standard"} Asr`].filter(Boolean).join(", ")}. Follow your masjid where it differs.
            </Text>
          </>
        )}
      </ScrollView>
      {citySheet}
    </SafeAreaView>
  );
}
