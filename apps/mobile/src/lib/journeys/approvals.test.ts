import { expect, it } from "vitest";

import { EVENTS, eventDates } from "@shared/events";
import { APPROVED } from "./approvals";
import { CONTENT } from "./content";

const ayahs = (slug: string) => CONTENT[slug].days.flatMap((day) => day.verse ?? []).join(", ");

function manifest(): string {
  const waiting = { ayahs: 0, artwork: 0 };
  const parts = EVENTS.map((event, index) => {
    const { days, unit, about } = CONTENT[event.slug];
    const list = ayahs(event.slug);
    const words = !list ? "None used" : APPROVED[event.slug]?.ayahs === list ? (APPROVED[event.slug].note ?? "Approved") : "**Needs your yes**";
    const art = APPROVED[event.slug]?.artwork ? "Approved" : "**Needs your yes**";
    if (words.startsWith("**")) waiting.ayahs += 1;
    if (art.startsWith("**")) waiting.artwork += 1;
    return [
      `## ${String(index + 1).padStart(2, "0")}. ${event.title}`,
      "",
      `${eventDates(event)}. ${event.short}`,
      "",
      `- Ayahs: ${words}`,
      `- Picture: ${art}. \`public/events-art/${event.slug}.jpg\` and \`${event.slug}-tall.jpg\``,
      `- Said before joining: ${about}`,
      "",
      `| ${unit} | Theme | Ayah | Question |`,
      "| --- | --- | --- | --- |",
      ...days.map((day, i) => `| ${i + 1} | ${day.theme} | ${day.verse ? `[${day.verse}](https://quran.com/${day.verse.replace(":", "/")})` : ""} | ${day.question} |`),
    ].join("\n");
  });
  return [
    "# Event approvals",
    "",
    "Made from `content.ts`, `events.ts` and `approvals.ts` by `approvals.test.ts`. Do not edit it by hand: run `npx vitest run approvals -u`.",
    "",
    waiting.ayahs || waiting.artwork
      ? `Waiting: ayahs for ${waiting.ayahs} events, pictures for ${waiting.artwork}. Do not put a version in the App Store while anything here needs a yes.`
      : "Nothing is waiting. Every ayah and picture below has the owner's yes.",
    "",
    ...parts.flatMap((part) => [part, ""]),
  ].join("\n");
}

it("keeps the approval list true to what the app holds", async () => {
  await expect(manifest()).toMatchFileSnapshot("../../../../../docs/EVENT_APPROVALS.md");
});

it("never counts a changed ayah list as approved", () => {
  for (const [slug, { ayahs: approved }] of Object.entries(APPROVED)) if (approved) expect(ayahs(slug), slug).toBe(approved);
});
