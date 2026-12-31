import * as Notifications from "expo-notifications";
import { eventSlugFromUrl, findEvent } from "@shared/events";
import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState, Linking, Platform } from "react-native";

import { useJourneys } from "../../hooks/useJourneys";
import { journeyHref } from "../../lib/journeys/registry";
import { planJourneyReminders } from "../../lib/journeys/reminders";
import { logProductEvent } from "../../lib/analytics/mobile-product-events";
import { onJourneySaveFailed } from "../../lib/journeys/storage";
import { journeyFromResponse, setJourneyReminders } from "../../lib/notifications/journey-scheduler";
import { useRestMode } from "../RestMode";

/** Keeps the optional reminders true to what someone chose, and opens the journey a reminder was about. */
export function JourneyEffects() {
  const router = useRouter();
  const { state } = useJourneys();
  const rest = useRestMode();
  const opened = useRef(new Set<string>());
  const pathname = usePathname();
  const asked = useRef<string | null>(null);
  const place = useRef(pathname);

  // Counts only that an event link worked or did not. Which event it was is never part of it.
  useEffect(() => {
    if (Platform.OS === "web") return;
    let alive = true;
    const look = (url: string | null | undefined) => {
      const slug = eventSlugFromUrl(url);
      if (!alive || slug === null) return;
      const event = findEvent(slug);
      if (!event) return logProductEvent("deep_link_failure");
      // During setup the page opens later, so it counts once the journey is really on the screen.
      if (place.current === journeyHref(event.slug)) logProductEvent("deep_link_success");
      else asked.current = journeyHref(event.slug);
    };
    void Linking.getInitialURL().then(look).catch(() => {});
    const sub = Linking.addEventListener("url", ({ url }) => look(url));
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  useEffect(() => {
    place.current = pathname;
    if (asked.current !== pathname) return;
    asked.current = null;
    logProductEvent("deep_link_success");
  }, [pathname]);

  useEffect(() => onJourneySaveFailed(() => logProductEvent("storage_failed")), []);

  useEffect(() => {
    if (Platform.OS === "web" || !state || !rest.ready) return;
    const set = () => void setJourneyReminders(rest.paused ? [] : planJourneyReminders(state, Date.now())).catch(() => {});
    set();
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") set();
    });
    return () => sub.remove();
  }, [rest.paused, rest.ready, state]);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const slug = journeyFromResponse(response);
      const id = response ? `${response.notification.request.identifier}:${response.notification.date}` : "";
      if (!slug || opened.current.has(id)) return;
      opened.current.add(id);
      router.navigate(journeyHref(slug));
    };
    const last = Notifications.getLastNotificationResponse();
    if (journeyFromResponse(last)) {
      open(last);
      Notifications.clearLastNotificationResponse();
    }
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [router]);

  return null;
}
