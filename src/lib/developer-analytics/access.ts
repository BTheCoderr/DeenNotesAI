/** Account ids, not emails, because an email can be changed. An empty or missing list lets nobody in. */
export function isDeveloperAdmin(userId: string | null | undefined, allowed: string | undefined): boolean {
  if (!userId) return false;
  return (allowed ?? "").split(",").map((row) => row.trim().toLowerCase()).filter((row) => /^[0-9a-f-]{36}$/.test(row)).includes(userId.toLowerCase());
}
