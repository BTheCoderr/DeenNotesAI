import { columnWidth, compactWidth, space } from "./tokens";

/** Page margins for a given width: ordinary on a phone, wide enough to centre the column on an iPad. */
export function columnFor(width: number) {
  const compact = width <= compactWidth;
  const rowGutter: number = compact ? space.gutterCompact : space.gutter;
  const gutter = Math.max(rowGutter, Math.floor((width - columnWidth) / 2));
  return { compact, rowGutter, gutter, wide: width >= columnWidth + 2 * space.gutter };
}
