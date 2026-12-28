import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";

import { usePrayerToday } from "../../api/hooks/usePrayerToday";
import { PrayerPreferencesSegment } from "../../screens/mihrab/PrayerTabLegacySegments";
import { usePremium } from "../../hooks/usePremium";
import { usePremiumFeatureFlags } from "../../hooks/usePremiumFeatureFlags";
import {
  readMobilePrayerLocationPrefs,
  writeMobilePrayerLocationPrefs,
} from "../../lib/mobile-prayer-prefs";
import {
  readNotificationPermissionRecord,
  requestNotificationPermissions,
  syncNotificationPermissionRecord,
} from "../../lib/notifications";
import { bumpPrayerNotificationSchedule } from "../../lib/notifications/prayer-schedule-signal";
import { refreshStoredDeviceLocation } from "../../lib/prayer-location";

/** Real prayer preference controls, backed by the same stores the Prayer tab used. */
export function PrayerSettingsEditor() {
  const queryClient = useQueryClient();
  const { openPaywall } = usePremium();
  const { canUseAdvancedPrayerReminders } = usePremiumFeatureFlags();
  const { data } = usePrayerToday();
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");
  const [useDevice, setUseDevice] = useState(false);
  const [locBusy, setLocBusy] = useState(false);
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyHint, setNotifyHint] = useState<string | null>(null);
  const [methodId, setMethodId] = useState(2);
  const [madhab, setMadhab] = useState<0 | 1>(0);
  const [timeFormat, setTimeFormat] = useState<"system" | "12" | "24">("system");
  const [permissionLine, setPermissionLine] = useState<string | null>(null);

  useEffect(() => {
    void readMobilePrayerLocationPrefs().then((p) => {
      if (!p) return;
      setCity(p.city);
      setCountry(p.country);
      setRegion(p.region ?? "");
      setUseDevice(p.locationMode === "device");
      setMethodId(typeof p.method === "number" ? p.method : 2);
      setMadhab(p.school === 1 ? 1 : 0);
      setTimeFormat(p.timeFormat ?? "system");
    });
    void syncNotificationPermissionRecord().then(async () => {
      const snap = await readNotificationPermissionRecord();
      setPermissionLine(snap?.status ?? null);
    });
  }, []);

  const ok = data && "ok" in data && data.ok;
  const label = ok ? data.locationLabel : "Choose a city or enable location";

  const invalidatePrayer = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["prayer"] });
  }, [queryClient]);

  return (
    <PrayerPreferencesSegment
      label={label}
      city={city}
      country={country}
      region={region}
      useDevice={useDevice}
      locBusy={locBusy}
      methodId={methodId}
      madhab={madhab}
      timeFormat={timeFormat}
      permissionLine={permissionLine}
      notifyBusy={notifyBusy}
      notifyHint={notifyHint}
      plannerUnlocked={canUseAdvancedPrayerReminders}
      onCity={setCity}
      onCountry={setCountry}
      onRegion={setRegion}
      onToggleDevice={(next) => {
        void (async () => {
          if (next) {
            setLocBusy(true);
            try {
              const { prefs } = await refreshStoredDeviceLocation();
              setUseDevice(prefs.locationMode === "device");
              await invalidatePrayer();
              bumpPrayerNotificationSchedule();
            } finally {
              setLocBusy(false);
            }
          } else {
            await writeMobilePrayerLocationPrefs({
              locationMode: "manual",
              latitude: undefined,
              longitude: undefined,
            });
            setUseDevice(false);
            await invalidatePrayer();
            bumpPrayerNotificationSchedule();
          }
        })();
      }}
      onRefreshLocation={() => {
        setLocBusy(true);
        void refreshStoredDeviceLocation()
          .then(async ({ prefs }) => {
            setUseDevice(prefs.locationMode === "device");
            await invalidatePrayer();
            bumpPrayerNotificationSchedule();
          })
          .finally(() => setLocBusy(false));
      }}
      onSaveManual={() => {
        const c = city.trim();
        const co = country.trim();
        if (!c || !co) return;
        void writeMobilePrayerLocationPrefs({
          city: c,
          country: co,
          region: region.trim() || undefined,
          locationMode: "manual",
          latitude: undefined,
          longitude: undefined,
        }).then(async () => {
          setUseDevice(false);
          await invalidatePrayer();
          bumpPrayerNotificationSchedule();
        });
      }}
      onMethod={(id) => {
        setMethodId(id);
        void writeMobilePrayerLocationPrefs({ method: id }).then(async () => {
          bumpPrayerNotificationSchedule();
          await invalidatePrayer();
        });
      }}
      onTimeFormat={(value) => {
        setTimeFormat(value);
        void writeMobilePrayerLocationPrefs({ timeFormat: value }).then(() => invalidatePrayer());
      }}
      onMadhab={(id) => {
        setMadhab(id);
        void writeMobilePrayerLocationPrefs({ school: id }).then(async () => {
          bumpPrayerNotificationSchedule();
          await invalidatePrayer();
        });
      }}
      onRequestNotifications={() => {
        setNotifyBusy(true);
        setNotifyHint(null);
        void requestNotificationPermissions()
          .then(async (granted) => {
            await syncNotificationPermissionRecord();
            const snap = await readNotificationPermissionRecord();
            setPermissionLine(snap?.status ?? (granted ? "granted" : "denied"));
            bumpPrayerNotificationSchedule();
            await invalidatePrayer();
            setNotifyHint(
              granted
                ? "Reminders are allowed. Salah times still refresh when you open Today or Prayer."
                : "Notifications are off. Salah times still refresh when you open Today or Prayer.",
            );
          })
          .finally(() => setNotifyBusy(false));
      }}
      onPaywallReminders={() => openPaywall("advanced_prayer_reminders")}
      onAfterReminderChange={() => void invalidatePrayer()}
    />
  );
}
