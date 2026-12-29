/** Links to the iPhone app. Safe for Client and Server Components. */

export const APP_STORE_ID = "6767057471";

const LISTING = `https://apps.apple.com/us/app/deennotes-ai/id${APP_STORE_ID}`;

const fromEnv = process.env.NEXT_PUBLIC_APP_STORE_URL?.trim();

export const APP_STORE_URL =
  fromEnv && /^https?:\/\//i.test(fromEnv) ? fromEnv : LISTING;
