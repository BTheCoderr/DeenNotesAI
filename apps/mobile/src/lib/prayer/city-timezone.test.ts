import { describe, expect, it } from "vitest";

import { ianaTimeZoneForCityCountry, resolvePrayerTimeZone } from "./city-timezone";

describe("ianaTimeZoneForCityCountry", () => {
  it("maps acceptance cities", () => {
    expect(ianaTimeZoneForCityCountry("Providence", "United States")).toBe("America/New_York");
    expect(ianaTimeZoneForCityCountry("Los Angeles", "United States")).toBe("America/Los_Angeles");
    expect(ianaTimeZoneForCityCountry("London", "United Kingdom")).toBe("Europe/London");
    expect(ianaTimeZoneForCityCountry("Dubai", "United Arab Emirates")).toBe("Asia/Dubai");
  });
});

describe("resolvePrayerTimeZone", () => {
  it("prefers stored zone from API", () => {
    expect(
      resolvePrayerTimeZone({
        storedTimeZone: "Asia/Dubai",
        city: "London",
        country: "United Kingdom",
      }),
    ).toBe("Asia/Dubai");
  });
});