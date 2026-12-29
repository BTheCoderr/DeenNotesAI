import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { Button } from "../../design-system/Button";
import { SearchField } from "../../design-system/Fields";
import { Row } from "../../design-system/Row";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { filterCities, sameCity, savePrayerCity, typedCity, type PrayerCity } from "../../lib/prayer/cities";
import { searchCity } from "../../lib/prayer/city-search";
import { readMobilePrayerLocationPrefs } from "../../lib/mobile-prayer-prefs";
import { bumpPrayerNotificationSchedule } from "../../lib/notifications/prayer-schedule-signal";
import { refreshStoredDeviceLocation } from "../../lib/prayer-location";
import { haptic } from "../../theme/haptics";

export type ChosenPlace = { label: string };

/** Search a city, or use the phone's location. Nothing is guessed. */
export function CityPicker({ onChosen }: { onChosen?: (place: ChosenPlace) => void }) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<PrayerCity[]>([]);
  const [current, setCurrent] = useState<PrayerCity | null>(null);
  const [device, setDevice] = useState(false);
  const [busy, setBusy] = useState<"search" | "location" | null>(null);
  const [error, setError] = useState("");
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    void readMobilePrayerLocationPrefs().then((prefs) => {
      if (!alive.current || !prefs) return;
      const onDevice = prefs.locationMode === "device" && prefs.latitude !== undefined;
      setDevice(onDevice);
      if (!onDevice && prefs.city.trim()) setCurrent({ city: prefs.city, country: prefs.country });
    });
    return () => {
      alive.current = false;
    };
  }, []);

  async function saved(label: string) {
    haptic("selection");
    await queryClient.invalidateQueries({ queryKey: ["prayer"] });
    bumpPrayerNotificationSchedule();
    onChosen?.({ label });
  }

  async function choose(place: PrayerCity) {
    setError("");
    try {
      await savePrayerCity(place);
      if (!alive.current) return;
      setCurrent(place);
      setDevice(false);
      await saved(place.city);
    } catch {
      if (alive.current) setError("That city did not save. Please try again.");
    }
  }

  async function locate() {
    if (busy) return;
    setBusy("location");
    setError("");
    try {
      const { prefs } = await refreshStoredDeviceLocation();
      if (!alive.current) return;
      if (prefs.locationMode === "device") {
        setDevice(true);
        setCurrent(null);
        await saved("your location");
      } else {
        setError("Location is off for DeenNotes. Choose a city here, or allow location in iPhone Settings.");
      }
    } catch {
      if (alive.current) setError("Your location could not be found. Choose a city here instead.");
    } finally {
      if (alive.current) setBusy(null);
    }
  }

  async function search() {
    const typed = query.trim();
    if (busy || typed.length < 2) return;
    setBusy("search");
    setError("");
    try {
      const rows = await searchCity(typed);
      if (!alive.current) return;
      setFound(rows);
      if (!rows.length) setError("No city by that name. Try adding the country, such as “Denver, United States”.");
    } catch {
      if (alive.current) setError("City search needs a connection. You can type the city and country, such as “Denver, United States”.");
    } finally {
      if (alive.current) setBusy(null);
    }
  }

  const listed = filterCities(query);
  const full = typedCity(query);
  const extra = [...found, ...(full ? [full] : [])].filter((row) => !listed.some((c) => sameCity(c, row)));
  const rows = [...listed, ...extra.filter((row, i) => extra.findIndex((r) => sameCity(r, row)) === i)];
  const shown = current && !query.trim() && !rows.some((row) => sameCity(current, row)) ? [current, ...rows] : rows;

  return (
    <View>
      <SearchField
        label="Search for a city"
        placeholder="Search for a city"
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setFound([]);
          setError("");
        }}
        autoCapitalize="words"
        returnKeyType="search"
        onSubmitEditing={() => void search()}
      />
      <Button
        kind="text"
        icon="pin"
        label={busy === "location" ? "Finding you…" : device ? "Using your current location" : "Use my current location"}
        onPress={() => void locate()}
        busy={busy === "location"}
        style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {shown.map((row, index) => (
        <Row
          key={`${row.city}|${row.region ?? ""}|${row.country}`}
          first={index === 0}
          kind="choice"
          title={row.city}
          sub={query.trim() ? [row.region, row.country].filter(Boolean).join(", ") : undefined}
          selected={!device && sameCity(current, row)}
          onPress={() => void choose(row)}
        />
      ))}
      {query.trim().length > 1 && !found.length ? (
        <Button
          kind="text"
          icon="search"
          label={busy === "search" ? "Searching…" : `Search everywhere for “${query.trim()}”`}
          busy={busy === "search"}
          onPress={() => void search()}
          style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
        />
      ) : null}
      {!shown.length && !query.trim() ? <Text variant="secondary">Type a city to begin.</Text> : null}
    </View>
  );
}
