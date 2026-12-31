/** Links to the iPhone app. Safe for Client and Server Components. */

import { APPLE_APP_ID } from "@/shared/events";

export const APP_STORE_ID = APPLE_APP_ID;

/**
 * The home page shows app version 1.1. Set this to false once 1.1 is in the
 * App Store: it removes the "next update" notes and restores the no-account line.
 */
export const SHOWS_UPCOMING_APP = true;

const LISTING = `https://apps.apple.com/us/app/deennotes-ai/id${APP_STORE_ID}`;

const fromEnv = process.env.NEXT_PUBLIC_APP_STORE_URL?.trim();

export const APP_STORE_URL =
  fromEnv && /^https?:\/\//i.test(fromEnv) ? fromEnv : LISTING;
