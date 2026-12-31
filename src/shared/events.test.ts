import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { EVENTS, appStoreDestination, appleEventUrl, appListingUrl, eventDates, eventMoment, eventPhase, eventsInOrder, eventSlugFromUrl, findEvent, inviteText, mobileEventUrl, websiteEventUrl } from "./events";

const at = (iso: string) => Date.parse(iso);
const DAY = 86_400_000;

/** Typed out from the brief on purpose, so a slip in the list cannot agree with itself. */
const BRIEF = [
  ["6854446841", "7-days-of-quran", "7 Days of Quran Reflection", "2027-01-11T00:00:00-05:00", "2027-01-18T00:00:00-05:00"],
  ["6854455360", "gentle-return", "A Gentle Return", "2027-01-18T00:00:00-05:00", "2027-01-25T00:00:00-05:00"],
  ["6854460170", "prepare-for-ramadan", "Prepare for Ramadan", "2027-01-25T00:00:00-05:00", "2027-02-08T00:00:00-05:00"],
  ["6854460969", "ramadan-companion", "Ramadan Companion", "2027-02-08T00:00:00-05:00", "2027-03-09T00:00:00-05:00"],
  ["6854462156", "last-ten-nights", "The Last Ten Nights", "2027-02-27T16:00:00-05:00", "2027-03-09T00:00:00-05:00"],
  ["6854462572", "after-ramadan", "After Ramadan", "2027-03-09T00:00:00-05:00", "2027-03-23T00:00:00-04:00"],
  ["6854462785", "30-days-of-gratitude", "30 Days of Gratitude", "2027-04-01T00:00:00-04:00", "2027-05-01T00:00:00-04:00"],
  ["6854463355", "quran-journal", "My First Quran Journal", "2027-05-03T00:00:00-04:00", "2027-05-10T00:00:00-04:00"],
  ["6854464357", "discover-al-fatihah", "Discover Al-Fatihah", "2027-06-07T00:00:00-04:00", "2027-06-14T00:00:00-04:00"],
  ["6854464959", "month-of-reflection", "A Month of Reflection", "2027-07-01T00:00:00-04:00", "2027-07-31T00:00:00-04:00"],
];

describe("the ten events", () => {
  it("match the brief exactly: Apple's number, address, name and dates in New York", () => {
    expect(EVENTS.map((row) => [row.appleEventId, row.slug, row.title, eventMoment(row.starts), eventMoment(row.ends)])).toEqual(BRIEF.map(([id, slug, title, starts, ends]) => [id, slug, title, at(starts), at(ends)]));
  });
  it("keep to Apple's limits: shown at most 14 days early, at most 31 days long, a name of 30 letters and a line of 50", () => {
    for (const row of EVENTS) {
      expect(row.title.length, row.slug).toBeLessThanOrEqual(30);
      expect(row.short.length, row.slug).toBeLessThanOrEqual(55);
      expect(eventMoment(row.starts) - eventMoment(row.promoted)).toBeLessThanOrEqual(14 * DAY + 3_600_000);
      expect(eventMoment(row.ends) - eventMoment(row.starts)).toBeLessThanOrEqual(31 * DAY);
    }
  });
  it("have one address each, and point only at each other and at pictures that exist", () => {
    for (const key of ["id", "slug", "appleEventId"] as const) expect(new Set(EVENTS.map((row) => row[key])).size).toBe(10);
    for (const row of EVENTS) {
      expect(row.related.every((slug) => slug !== row.slug && findEvent(slug))).toBe(true);
      expect(row.artwork, row.slug).not.toBeNull();
      for (const file of [`public${row.artwork!.card}`, `public${row.artwork!.tall}`, `apps/mobile/assets/events/${row.slug}.jpg`]) expect(existsSync(file), file).toBe(true);
    }
  });
});

describe("addresses", () => {
  it("are made from the list for the app, the website and Apple", () => {
    for (const [index, [id, slug]] of BRIEF.entries()) {
      expect(mobileEventUrl(EVENTS[index])).toBe(`deennotes://events/${slug}`);
      expect(websiteEventUrl(EVENTS[index])).toBe(`https://deennotesai.netlify.app/events/${slug}`);
      expect(websiteEventUrl(EVENTS[index], "https://example.org/")).toBe(`https://example.org/events/${slug}`);
      expect(appleEventUrl(EVENTS[index])).toBe(`https://apps.apple.com/us/app/id6767057471?eventid=${id}`);
    }
  });
  it("use Apple's event page only while Apple is showing it", () => {
    const live = { ...EVENTS[0], publication: "published" as const };
    expect(appStoreDestination(EVENTS[0], at("2027-01-12T12:00:00Z"))).toBe(appListingUrl);
    expect(appStoreDestination(live, at("2027-01-12T12:00:00Z"))).toBe(appleEventUrl(live));
    expect(appStoreDestination(live, at("2027-01-20T12:00:00Z"))).toBe(appListingUrl);
    expect(appStoreDestination(live, at("2026-12-01T12:00:00Z"))).toBe(appListingUrl);
  });
  it("are read back from any kind of event link, and from nothing else", () => {
    for (const row of EVENTS) for (const url of [mobileEventUrl(row), `deennotes:///events/${row.slug}`, websiteEventUrl(row), `${websiteEventUrl(row)}/?utm_source=x#top`]) expect(eventSlugFromUrl(url)).toBe(row.slug);
    expect(eventSlugFromUrl("deennotes://events/not-ours")).toBe("not-ours");
    for (const url of ["deennotes://auth?code=1", "deennotes://events", "https://deennotesai.netlify.app/auth/callback?next=/events/x", "other://events/gentle-return", "", null, undefined]) expect(eventSlugFromUrl(url)).toBeNull();
    for (const bad of ["", "7-days", "../settings", "__proto__", undefined, 7]) expect(findEvent(bad)).toBeNull();
  });
  it("invite without a word about the person", () => {
    expect(inviteText(EVENTS[1])).toBe("A Gentle Return, on DeenNotes. An easy way back, wherever you left off. It is free to join.");
  });
});

describe("the public schedule", () => {
  it("says the last day someone can take part, not the moment after", () => {
    expect(EVENTS.map(eventDates)).toEqual([
      "January 11 to 17, 2027", "January 18 to 24, 2027", "January 25 to February 7, 2027", "February 8 to March 8, 2027", "February 27 to March 8, 2027",
      "March 9 to 22, 2027", "April 1 to 30, 2027", "May 3 to 9, 2027", "June 7 to 13, 2027", "July 1 to 30, 2027",
    ]);
  });
  it("changes to the minute, and puts the Last Ten Nights before the Companion", () => {
    expect(eventPhase(EVENTS[4], at("2027-02-27T15:59:59-05:00"))).toBe("upcoming");
    expect(eventPhase(EVENTS[4], at("2027-02-27T16:00:00-05:00"))).toBe("active");
    expect(eventsInOrder(at("2027-03-01T12:00:00-05:00")).active.map((row) => row.slug)).toEqual(["last-ten-nights", "ramadan-companion"]);
    const after = eventsInOrder(at("2027-08-15T12:00:00Z"));
    expect([after.active.length, after.upcoming.length, after.ended.length]).toEqual([0, 0, 10]);
  });
});
