import { Redirect } from "expo-router";

import { journeyHref, SEVEN_DAYS_SLUG } from "../src/lib/journeys/registry";

/** The first address this journey had. It now lives with the other events. */
export default function SevenDaysScreen() {
  return <Redirect href={journeyHref(SEVEN_DAYS_SLUG)} />;
}
