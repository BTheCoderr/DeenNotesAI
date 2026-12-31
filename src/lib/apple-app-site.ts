export const BUNDLE_ID = "io.deennotes.app";

/**
 * What an iPhone reads to let DeenNotes open this site's event pages. Only /events pages are listed, so signing in,
 * password resets and everything else stay in the browser. Null until the real Team ID is set on the server.
 */
export function appleAppSite(teamId: string | undefined) {
  const team = teamId?.trim() ?? "";
  if (!/^[A-Z0-9]{10}$/.test(team)) return null;
  return { applinks: { details: [{ appIDs: [`${team}.${BUNDLE_ID}`], components: [{ "/": "/events/*", comment: "Journeys" }] }] } };
}
