import type { Metadata } from "next";

import { DEFAULT_SITE_ORIGIN } from "../shared/events";

/**
 * Canonical site URL for Open Graph, redirects, and legal page metadata.
 * Set `NEXT_PUBLIC_SITE_URL` in production (e.g. https://your-app.netlify.app).
 */
export function getSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  if (process.env.VERCEL_URL)
    return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`;
  // The live site must never call itself localhost in link previews and search results.
  return process.env.NODE_ENV === "production" ? DEFAULT_SITE_ORIGIN : "http://localhost:3000";
}

export const SITE_DESCRIPTION =
  "Read the Quran, follow your prayer times, and keep what stayed with you from an ayah or a khutbah.";

/** Shown on legal pages; update when counsel revises documents. */
export const LEGAL_LAST_UPDATED = "December 29, 2026";

/** SEO bundle for public static routes (canonical + OG + Twitter summary). */
export function publicPageMeta(
  pathname: string,
  titleSegment: string,
  description: string,
): Metadata {
  const base = getSiteUrl();
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const url = `${base}${path}`;
  const fullTitle = `${titleSegment} · DeenNotes AI`;
  return {
    title: titleSegment,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website" as const,
      url,
      siteName: "DeenNotes AI",
      title: fullTitle,
      description,
      images: [{ url: "/og.png", width: 1200, height: 630, alt: "DeenNotes AI" }],
    },
    twitter: {
      card: "summary_large_image" as const,
      title: fullTitle,
      description,
      images: ["/og.png"],
    },
    robots: { index: true, follow: true } as const,
  };
}
