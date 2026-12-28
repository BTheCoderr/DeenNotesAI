import type { UseQueryResult } from "@tanstack/react-query";

import type { PrayerCalendarDayDto, PrayerCalendarPayload, PrayerRamadanResponse } from "../../api/types";
import { Pressable, ScrollView, View } from "react-native";

import { PrayerReminderPrefs } from "../../components/PrayerReminderPrefs";
import { Button } from "../../design-system/Button";
import { NoteInput } from "../../design-system/Fields";
import { Row, Section } from "../../design-system/Row";
import { Skeleton, StateMessage } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import {
  CALCULATION_METHOD_OPTIONS,
  MADHAB_OPTIONS,
} from "../../lib/prayer/prayer-methods";
import { useTheme } from "../../theme/ThemeProvider";


export function PrayerTodayLoading() {
  return (
    <View style={{ paddingVertical: 28, alignItems: "center", gap: 12 }} accessibilityRole="progressbar">
      <Skeleton height={88} />
      <Skeleton height={14} width="70%" />
      <Text variant="secondary" center>
        Loading prayer times…
      </Text>
    </View>
  );
}

export function PrayerTodayError({
  message,
  onRetry,
  retrying,
}: {
  message?: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <StateMessage
      title="Prayer times are pausing"
      body="Check your connection or choose a city in Preferences."
      action={retrying ? "Refreshing…" : "Try again gently"}
      onAction={onRetry}
    />
  );
}

export function PrayerLocalityCard({
  label,
  hijriLabel,
  currentPrayer,
  currentLabel,
}: {
  label: string;
  hijriLabel: string;
  currentPrayer?: string | null;
  currentLabel?: string;
}) {
  return (
    <Section title="Your locality" top={14}>
      <Text variant="subheading">{label}</Text>
      <Text variant="note">{hijriLabel}</Text>
      <Text variant="secondary">
        Now · {currentPrayer ?? "—"} ({currentLabel ?? "—"})
      </Text>
    </Section>
  );
}

export function RamadanSegment({
  unlocked,
  query,
  onPaywall,
}: {
  unlocked: boolean;
  query: UseQueryResult<PrayerRamadanResponse>;
  onPaywall: () => void;
}) {
  if (!unlocked) {
    return (
      <Section title="Ramadan window" top={14}>
        <Text variant="secondary">
          Month-aware overlays, tarawīh scaffolding, and this seasonal card stay with DeenNotes Plus subscribers.
        </Text>
        <Button label="Explore Plus calmly" onPress={onPaywall} style={{ marginTop: 14 }} />
      </Section>
    );
  }
  return (
    <Section title="Ramadan window" top={14}>
      {query.isLoading ? (
        <View style={{ gap: 8, paddingVertical: 8 }}>
          <Skeleton height={48} />
          <Skeleton height={12} width="92%" />
        </View>
      ) : query.error ? (
        <Text variant="secondary">
          Ramadan dates could not load right now. Pull to refresh on Today or check your connection.
        </Text>
      ) : query.data?.ok ? (
        <>
          <Text variant="secondary">
            Hijri year reference: {query.data.hijriYear ?? "—"}. Gregorian overlap month: {query.data.gregorianMonth ?? "—"} /{" "}
            {query.data.gregorianYear ?? "—"}.
          </Text>
          <Text variant="small">
            Detailed fasting boundaries depend on your locality and sighting conventions — stay gentle with your
            community&apos;s guidance. Times for today still reflect your Prayer tab baseline.
          </Text>
        </>
      ) : (
        <Text variant="secondary">Ramadan data unavailable for this request.</Text>
      )}
    </Section>
  );
}

export function CalendarSegment({
  unlocked,
  query,
  onPaywall,
}: {
  unlocked: boolean;
  query: UseQueryResult<PrayerCalendarPayload | undefined>;
  onPaywall: () => void;
}) {
  if (!unlocked) {
    return (
      <Section title="Month at a glance" top={14}>
        <Text variant="secondary">
          Planner-style month strips stay with DeenNotes Plus — today&apos;s salah times remain open for everyone.
        </Text>
        <Button label="Unlock planner tools" onPress={onPaywall} style={{ marginTop: 14 }} />
      </Section>
    );
  }
  return (
    <Section title="Month at a glance" top={14}>
      {query.isLoading ? (
        <View style={{ gap: 8, paddingVertical: 8 }}>
          <Skeleton height={52} />
          <Skeleton height={12} width="84%" />
        </View>
      ) : query.error ? (
        <Text variant="secondary">The month view could not load. Check your connection or try again in a moment.</Text>
      ) : query.data?.days?.length ? (
        <>
          <Text variant="secondary">
            {query.data.locationLabel} · {query.data.month}/{query.data.year}
          </Text>
          {query.data.days.slice(0, 7).map((d: PrayerCalendarDayDto) => (
            <View
              key={d.gregorianReadable}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "transparent" }}
            >
              <View style={{ flex: 1 }}>
                <Text variant="rowTitle">{d.gregorianReadable}</Text>
                <Text variant="rowSub">{d.hijriLabel}</Text>
              </View>
              <Text variant="listTime">{d.timings.Fajr}</Text>
              <Text variant="listTime">{d.timings.Maghrib}</Text>
            </View>
          ))}
          <Text variant="small">Showing the first seven days — full grid interactions come later.</Text>
        </>
      ) : (
        <Text variant="secondary">No days in response.</Text>
      )}
    </Section>
  );
}

function MethodChip({
  label,
  selected,
  onPress,
  wide,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  wide?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={{
        maxWidth: wide ? undefined : 220,
        flex: wide ? 1 : undefined,
        width: wide ? undefined : 160,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: selected ? c.fill : c.line,
        backgroundColor: selected ? c.mint : c.bg2,
        justifyContent: "center",
        minHeight: 52,
      }}
    >
      <Text variant="small" tone={selected ? "emerald" : "ink"} center numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

export function PrayerPreferencesSegment(props: {
  label: string;
  city: string;
  country: string;
  region: string;
  useDevice: boolean;
  locBusy: boolean;
  methodId: number;
  madhab: 0 | 1;
  permissionLine: string | null;
  notifyBusy: boolean;
  notifyHint: string | null;
  plannerUnlocked: boolean;
  onCity: (v: string) => void;
  onCountry: (v: string) => void;
  onRegion: (v: string) => void;
  onToggleDevice: (v: boolean) => void;
  onRefreshLocation: () => void;
  onSaveManual: () => void;
  onMethod: (id: number) => void;
  onMadhab: (id: 0 | 1) => void;
  onRequestNotifications: () => void;
  onPaywallReminders: () => void;
  onAfterReminderChange: () => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Section title="Location" top={14}>
        <Text variant="secondary">
          Precise location uses your device coordinates when permitted. Otherwise enter a city and country — we do not
          assume a default place.
        </Text>
        <Text variant="subheading" style={{ marginTop: 8 }}>
          Now showing: {props.label}
        </Text>
        <Row
          first
          kind="switch"
          title="Use precise location"
          value={props.useDevice}
          disabled={props.locBusy}
          onPress={() => props.onToggleDevice(!props.useDevice)}
        />
        <Button
          kind="quiet"
          label={props.locBusy ? "Updating…" : "Refresh location fix"}
          disabled={props.locBusy}
          onPress={props.onRefreshLocation}
        />
        <NoteInput label="City" value={props.city} onChangeText={props.onCity} placeholder="City" minHeight={48} />
        <NoteInput label="Region" value={props.region} onChangeText={props.onRegion} placeholder="Region / state" minHeight={48} />
        <NoteInput label="Country" value={props.country} onChangeText={props.onCountry} placeholder="Country" minHeight={48} />
        <Button label="Save manual place" onPress={props.onSaveManual} />
      </Section>

      <Section title="Calculation method" top={24}>
        <Text variant="secondary">AlAdhan timings — choose the convention that matches your locality.</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 10 }}>
          {CALCULATION_METHOD_OPTIONS.map((opt) => (
            <MethodChip key={opt.id} label={opt.label} selected={props.methodId === opt.id} onPress={() => props.onMethod(opt.id)} />
          ))}
        </ScrollView>
      </Section>

      <Section title="Madhab" top={24}>
        <Text variant="secondary">Affects Asr — paired with the calculation method above.</Text>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
          {MADHAB_OPTIONS.map((opt) => (
            <MethodChip
              key={opt.id}
              wide
              label={opt.label}
              selected={props.madhab === opt.id}
              onPress={() => props.onMadhab(opt.id)}
            />
          ))}
        </View>
      </Section>

      <PrayerReminderPrefs
        advancedUnlocked={props.plannerUnlocked}
        onRequestAdvanced={props.onPaywallReminders}
        onAfterChange={props.onAfterReminderChange}
      />

      <Section title="Notifications" top={24}>
        <Text variant="secondary">
          Quiet local reminders timed to your salah — no marketing. You can decline; you can try again anytime from Prayer
          → Preferences.
        </Text>
        {props.permissionLine ? (
          <Text variant="small">System permission: {props.permissionLine}</Text>
        ) : null}
        <Button
          label={props.notifyBusy ? "Opening…" : "Allow reminders (you can refuse)"}
          disabled={props.notifyBusy}
          onPress={props.onRequestNotifications}
        />
        {props.notifyHint ? <Text variant="secondary">{props.notifyHint}</Text> : null}
      </Section>
    </View>
  );
}
