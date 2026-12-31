import { describe, expect, it } from "vitest";

import { resolveVerseAudioUrl } from "./audio-url";

describe("resolveVerseAudioUrl", () => {
  it("puts plain paths on the verses CDN", () => {
    expect(resolveVerseAudioUrl("Shatri/mp3/094006.mp3")).toBe("https://verses.quran.com/Shatri/mp3/094006.mp3");
    expect(resolveVerseAudioUrl("/Shatri/mp3/094006.mp3")).toBe("https://verses.quran.com/Shatri/mp3/094006.mp3");
  });

  it("keeps the host of addresses that come without a scheme", () => {
    expect(resolveVerseAudioUrl("//mirrors.quranicaudio.com/everyayah/Husary_64kbps/094006.mp3")).toBe(
      "https://mirrors.quranicaudio.com/everyayah/Husary_64kbps/094006.mp3",
    );
  });

  it("keeps full addresses and always uses https", () => {
    expect(resolveVerseAudioUrl("https://a.example/x.mp3")).toBe("https://a.example/x.mp3");
    expect(resolveVerseAudioUrl("http://a.example/x.mp3")).toBe("https://a.example/x.mp3");
  });
});
