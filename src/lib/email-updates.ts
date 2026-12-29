export const EMAIL_UPDATES_LABEL = "Email me news about DeenNotes";

/**
 * The choice lives in Supabase user metadata, under the same keys as the iPhone
 * app. A missing value means no.
 */
export function emailUpdatesData(wanted: boolean, now = new Date()) {
  return { email_updates: wanted, email_updates_at: now.toISOString() };
}

export function wantsEmailUpdates(metadata: Record<string, unknown> | null | undefined): boolean {
  return metadata?.email_updates === true;
}
