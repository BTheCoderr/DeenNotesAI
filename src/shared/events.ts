import { wallToEpoch } from "./zoned-time";

/**
 * Every campaign, once, for the app and the website. The dates are the public campaign, in New York.
 * They say nothing about when Ramadan begins for anyone: the app reads that from each person's own prayer calendar.
 * Planning dates from the 2026-12-30 brief. Check them against App Store Connect before each release.
 */
export const EVENT_TIME_ZONE = "America/New_York";
export const APPLE_APP_ID = "6767057471";
/** Only the starting value. The website and the app can each be given another one when there is a custom domain. */
export const DEFAULT_SITE_ORIGIN = "https://deennotesai.netlify.app";

export type Artwork = { /** 16:9 */ card: string; /** 9:16 */ tall: string; alt: string };
export type EventEntry = {
  id: string;
  appleEventId: string;
  slug: string;
  title: string;
  short: string;
  long: string;
  /** Clock times in EVENT_TIME_ZONE. `ends` is the first moment after it. */
  starts: string;
  ends: string;
  /** Apple shows an event at most 14 days early. */
  promoted: string;
  timeZone: typeof EVENT_TIME_ZONE;
  /** As chosen in App Store Connect. Null until someone has read it there. */
  badge: string | null;
  purpose: string | null;
  /** Higher goes first when events overlap. */
  priority: number;
  /** Paths on the website. Null until the picture exists. */
  artwork: Artwork | null;
  /** What someone will do, in plain words. */
  includes: readonly string[];
  related: readonly string[];
  /** Whether the journey can be used in the app. */
  content: "ready" | "draft";
  /** Where Apple's event stands. Only "published" ever sends anyone to Apple's event page. */
  publication: "draft" | "in_review" | "approved" | "published";
  /** Stays open in the app after the event. */
  archive: boolean;
};

const art = (slug: string, alt: string): Artwork => ({ card: `/events-art/${slug}.jpg`, tall: `/events-art/${slug}-tall.jpg`, alt });

const base = { timeZone: EVENT_TIME_ZONE, badge: null, purpose: null, content: "ready", archive: true } as const;

export const EVENTS: readonly EventEntry[] = [
  {
    ...base,
    id: "seven-days-2027",
    appleEventId: "6854446841",
    slug: "7-days-of-quran",
    title: "7 Days of Quran Reflection",
    short: "One ayah. One reflection. Seven days.",
    long: "Read one ayah a day, listen to it, and answer a question about your own life. By the end you have seven reflections in your own words, kept where you can come back to them.",
    starts: "2027-01-11T00:00",
    ends: "2027-01-18T00:00",
    promoted: "2026-12-28T00:00",
    priority: 50,
    artwork: art("7-days-of-quran", "An ivory bookmark under a gold arch, inside layered emerald arches."),
    includes: ["Seven ayahs, with Arabic, translation and recitation", "One personal question a day", "A place for your words and one thing to take with you", "Everything you kept, together at the end"],
    related: ["gentle-return", "quran-journal", "discover-al-fatihah"],
    publication: "in_review",
  },
  {
    ...base,
    id: "gentle-return-2027",
    appleEventId: "6854455360",
    slug: "gentle-return",
    title: "A Gentle Return",
    short: "An easy way back, wherever you left off.",
    long: "For anyone who has been away for a while. Seven short days with the Quran, each with one ayah and one small step. Start on any day and take as long as you like.",
    starts: "2027-01-18T00:00",
    ends: "2027-01-25T00:00",
    promoted: "2027-01-04T00:00",
    priority: 50,
    artwork: art("gentle-return", "A gold path leading through emerald arches toward light."),
    includes: ["Seven days, from intention to moving forward", "One ayah to read and hear each day", "One small step you can do in a few minutes", "No catching up. The next day waits for you"],
    related: ["7-days-of-quran", "prepare-for-ramadan", "quran-journal"],
    publication: "in_review",
  },
  {
    ...base,
    id: "prepare-ramadan-2027",
    appleEventId: "6854460170",
    slug: "prepare-for-ramadan",
    title: "Prepare for Ramadan",
    short: "Make a little room before the month arrives.",
    long: "Plan the month before it begins: a reading goal that fits your day, your intentions, the duas you want close, and a charity goal if you would like one.",
    starts: "2027-01-25T00:00",
    ends: "2027-02-08T00:00",
    promoted: "2027-01-11T00:00",
    priority: 60,
    artwork: art("prepare-for-ramadan", "An ivory journal under an emerald arch, with a gold crescent above it at dusk."),
    includes: ["A short checklist you can do in any order", "A Quran reading goal of your own", "One place for your intentions and duas", "A private charity goal, only if you want one"],
    related: ["ramadan-companion", "last-ten-nights", "gentle-return"],
    publication: "draft",
  },
  {
    ...base,
    id: "ramadan-companion-2027",
    appleEventId: "6854460969",
    slug: "ramadan-companion",
    title: "Ramadan Companion",
    short: "Fasting times, intentions and duas through the month.",
    long: "Your local times for Fajr and Maghrib, your Quran goal, your duas, and one quiet question a day. Everything follows the prayer calendar for your city.",
    starts: "2027-02-08T00:00",
    ends: "2027-03-09T00:00",
    promoted: "2027-01-25T00:00",
    priority: 70,
    artwork: art("ramadan-companion", "A lantern-lit courtyard at night, with a crescent above emerald arches."),
    includes: ["Fasting times for where you are", "A short reflection for each day", "Your Quran goal and personal plan", "Your duas, ready at Maghrib"],
    related: ["last-ten-nights", "prepare-for-ramadan", "after-ramadan"],
    publication: "draft",
  },
  {
    ...base,
    id: "last-ten-nights-2027",
    appleEventId: "6854462156",
    slug: "last-ten-nights",
    title: "The Last Ten Nights",
    short: "A quiet place for the last nights of the month.",
    long: "Keep your duas together, return to the ayahs you saved, and write a few lines each night. No one knows for certain which night is Laylat al-Qadr, so each night has its own place.",
    starts: "2027-02-27T16:00",
    ends: "2027-03-09T00:00",
    promoted: "2027-02-13T16:00",
    priority: 100,
    artwork: art("last-ten-nights", "Small warm lights leading to an arch that opens on a deep blue evening sky."),
    includes: ["Your duas in one list", "One reflection for each night", "The ayahs you saved, close at hand", "A quiet reminder, only if you turn it on"],
    related: ["ramadan-companion", "after-ramadan", "prepare-for-ramadan"],
    publication: "draft",
  },
  {
    ...base,
    id: "after-ramadan-2027",
    appleEventId: "6854462572",
    slug: "after-ramadan",
    title: "After Ramadan",
    short: "Keep something small from the month.",
    long: "Look back at what you wrote in Ramadan, choose one thing to carry forward, and keep reading at a pace that fits an ordinary week.",
    starts: "2027-03-09T00:00",
    ends: "2027-03-23T00:00",
    promoted: "2027-02-23T00:00",
    priority: 60,
    artwork: art("after-ramadan", "An emerald journal with a gold ribbon in front of a sunrise seen through an ivory arch."),
    includes: ["A look back at your own Ramadan notes", "One goal to carry forward", "Your place in the Quran, right where you stopped", "A page for Shawwal plans, if you make any"],
    related: ["30-days-of-gratitude", "gentle-return", "quran-journal"],
    publication: "draft",
  },
  {
    ...base,
    id: "gratitude-2027",
    appleEventId: "6854462785",
    slug: "30-days-of-gratitude",
    title: "30 Days of Gratitude",
    short: "One thing to be thankful for at a time.",
    long: "Thirty different prompts, from someone who taught you something to a meal you remember. A line or two is enough. Your answers become a collection only you can read.",
    starts: "2027-04-01T00:00",
    ends: "2027-05-01T00:00",
    promoted: "2027-03-18T00:00",
    priority: 50,
    artwork: art("30-days-of-gratitude", "Emerald leaves with gold veins growing around a bright arch."),
    includes: ["Thirty different prompts", "A line or two is enough", "A private gratitude collection", "Any day, in any order"],
    related: ["month-of-reflection", "7-days-of-quran", "quran-journal"],
    publication: "draft",
  },
  {
    ...base,
    id: "quran-journal-2027",
    appleEventId: "6854463355",
    slug: "quran-journal",
    title: "My First Quran Journal",
    short: "Begin a journal of your own.",
    long: "Seven short lessons that end with a journal you made: write beside an ayah, link notes together, give them topics, and find them again later.",
    starts: "2027-05-03T00:00",
    ends: "2027-05-10T00:00",
    promoted: "2027-04-19T00:00",
    priority: 50,
    artwork: art("quran-journal", "An ivory journal with an emerald ribbon beside a gold pen."),
    includes: ["Write your first note beside an ayah", "Link an ayah to anything you wrote", "Use folders and topics you will remember", "Find a note again in seconds"],
    related: ["7-days-of-quran", "discover-al-fatihah", "month-of-reflection"],
    publication: "draft",
  },
  {
    ...base,
    id: "al-fatihah-2027",
    appleEventId: "6854464357",
    slug: "discover-al-fatihah",
    title: "Discover Al-Fatihah",
    short: "A week with the opening surah.",
    long: "One verse of Al-Fatihah a day, for seven days. Read it, hear it slowly, and write what you want to remember when you next say it in prayer.",
    starts: "2027-06-07T00:00",
    ends: "2027-06-14T00:00",
    promoted: "2027-05-24T00:00",
    priority: 50,
    artwork: art("discover-al-fatihah", "Seven arches, one inside another, leading from deep emerald to light."),
    includes: ["The seven verses, one each day", "Recitation you can repeat", "A personal question for each verse", "Tafsir from named scholars, if you want to read further"],
    related: ["quran-journal", "7-days-of-quran", "month-of-reflection"],
    publication: "draft",
  },
  {
    ...base,
    id: "month-of-reflection-2027",
    appleEventId: "6854464959",
    slug: "month-of-reflection",
    title: "A Month of Reflection",
    short: "Thirty small moments to think.",
    long: "One question a day for thirty days, with a look back at the end of each week. By the end of the month you have a small collection of your own thoughts.",
    starts: "2027-07-01T00:00",
    ends: "2027-07-31T00:00",
    promoted: "2027-06-17T00:00",
    priority: 50,
    artwork: art("month-of-reflection", "A gold arch reflected in a still pool."),
    includes: ["Thirty different questions", "A look back each week", "Your whole month, collected at the end", "Any day, in any order"],
    related: ["30-days-of-gratitude", "quran-journal", "7-days-of-quran"],
    publication: "draft",
  },
];

/** Forgives capitals, spaces and a stray slash. Null for anything that is not ours. */
export function findEvent(slug: unknown): EventEntry | null {
  const value = Array.isArray(slug) ? slug[0] : slug;
  if (typeof value !== "string") return null;
  const clean = value.trim().toLowerCase().replace(/^\/+|\/+$/g, "");
  return EVENTS.find((row) => row.slug === clean) ?? null;
}

/** "2027-02-27T16:00" on a clock in the event's time zone, as a moment. Summer time is taken into account. */
export function eventMoment(wall: string, timeZone: string = EVENT_TIME_ZONE): number {
  const [year, month, day, hour, minute] = wall.split(/[-T:]/).map(Number);
  return wallToEpoch({ year, month, day, hour, minute }, timeZone);
}

export type EventPhase = "upcoming" | "active" | "ended";
export function eventPhase(event: EventEntry, now: number): EventPhase {
  return now >= eventMoment(event.ends) ? "ended" : now >= eventMoment(event.starts) ? "active" : "upcoming";
}

/** On now first, by priority and then by what ends soonest. Then what is next. */
export function eventsInOrder(now: number, events: readonly EventEntry[] = EVENTS): { active: EventEntry[]; upcoming: EventEntry[]; ended: EventEntry[] } {
  const at = (phase: EventPhase) => events.filter((row) => eventPhase(row, now) === phase);
  return {
    active: at("active").sort((a, b) => b.priority - a.priority || eventMoment(a.ends) - eventMoment(b.ends)),
    upcoming: at("upcoming").sort((a, b) => eventMoment(a.starts) - eventMoment(b.starts)),
    ended: at("ended").sort((a, b) => eventMoment(b.ends) - eventMoment(a.ends)),
  };
}

const day = (ms: number, options: Intl.DateTimeFormatOptions) => new Date(ms).toLocaleDateString("en-US", { ...options, timeZone: EVENT_TIME_ZONE });
/** "Monday, January 11", read in the event's own time zone so everyone sees the same day. */
export const eventDate = (ms: number) => day(ms, { weekday: "long", month: "long", day: "numeric" });
/** "January 11 to 17, 2027". The last day shown is the last day someone can take part. */
export function eventDates(event: EventEntry): string {
  const from = eventMoment(event.starts);
  const last = eventMoment(event.ends) - 1;
  const month = day(from, { month: "long" });
  const same = month === day(last, { month: "long" });
  return `${month} ${day(from, { day: "numeric" })} to ${same ? "" : `${day(last, { month: "long" })} `}${day(last, { day: "numeric" })}, ${day(last, { year: "numeric" })}`;
}

export const appListingUrl = `https://apps.apple.com/us/app/id${APPLE_APP_ID}`;
export const appleEventUrl = (event: EventEntry) => `${appListingUrl}?eventid=${event.appleEventId}`;
/** Apple's event page only while Apple is showing it. The app's own page the rest of the time. */
export function appStoreDestination(event: EventEntry, now: number): string {
  const showing = event.publication === "published" && now >= eventMoment(event.promoted) && now < eventMoment(event.ends);
  return showing ? appleEventUrl(event) : appListingUrl;
}
export const eventPath = (slug: string) => `/events/${slug}` as const;
export const mobileEventUrl = (event: EventEntry) => `deennotes://events/${event.slug}`;
export const websiteEventUrl = (event: EventEntry, origin: string = DEFAULT_SITE_ORIGIN) => `${origin.replace(/\/+$/, "")}${eventPath(event.slug)}`;

/** An invitation. It never holds anyone's own words. */
export const inviteText = (event: EventEntry) => `${event.title}, on DeenNotes. ${event.short} It is free to join.`;

/**
 * The event a link asks for: "deennotes://events/x", "deennotes:///events/x" or "https://any-of-our-sites/events/x".
 * Null when it is not an event link at all, so sign-in links and the like are left alone. The slug may still be unknown.
 */
export function eventSlugFromUrl(url: string | null | undefined): string | null {
  const match = /^(?:deennotes:\/\/\/?|https:\/\/[^/?#]+\/)events\/([^/?#]+)\/?(?:[?#].*)?$/i.exec(url?.trim() ?? "");
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}
