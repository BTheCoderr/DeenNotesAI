/** Guest and signed-in preference keys stay separate without renaming existing stores. */
export function ownerScope(owner: string | null | undefined): string {
  const id = owner?.trim();
  return id ? id : "guest";
}

export function scopedStorageKey(base: string, owner: string | null | undefined): string {
  return `${base}.${ownerScope(owner)}`;
}
