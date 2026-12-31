export const QURAN_DOTCOM_VERSES_CDN_BASE = "https://verses.quran.com/";

/**
 * Turns the `url` Quran.com returns for an ayah into a playable address.
 * Most reciters come back as a path on the verses CDN ("Shatri/mp3/094006.mp3"), but some
 * come back as a full address on another host without a scheme ("//mirrors.quranicaudio.com/...").
 */
export function resolveVerseAudioUrl(raw: string): string {
  const url = raw.trim();
  if (/^https:\/\//i.test(url)) return url;
  if (/^http:\/\//i.test(url)) return url.replace(/^http:/i, "https:");
  if (url.startsWith("//")) return `https:${url}`;
  return `${QURAN_DOTCOM_VERSES_CDN_BASE}${url.replace(/^\/+/, "")}`;
}
