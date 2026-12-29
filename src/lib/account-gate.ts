/** Reading, prayer times and browsing are open to everyone. These pages save to, or show, an account. */
const ACCOUNT_PAGES = [
  "/app/new",
  "/app/notes",
  "/app/settings/account",
  "/app/settings/share-cards",
];

export function needsAccount(pathname: string): boolean {
  return ACCOUNT_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}

/** Someone who has signed in here before goes to sign-in; a new visitor goes to sign-up. */
export function accountGateUrl(pathname: string, search: string, returning: boolean): string {
  const next = encodeURIComponent(`${pathname}${search}`);
  return `${returning ? "/login" : "/signup"}?next=${next}`;
}
