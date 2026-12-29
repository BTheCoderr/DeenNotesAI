type Metadata = Record<string, unknown> | null | undefined;

/**
 * The person's choice about news by email, kept with their account so the app
 * and the website share it. Only an explicit yes counts. Account emails, such
 * as confirmations and password resets, do not depend on it.
 */
export function wantsEmailUpdates(metadata: Metadata): boolean {
  return metadata?.email_updates === true;
}

export function emailUpdatesChoice(wanted: boolean, now = new Date()) {
  return { email_updates: wanted, email_updates_at: now.toISOString() };
}
