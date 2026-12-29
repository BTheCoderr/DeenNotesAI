import { size } from "../../theme/tokens";

/** Height of the tab bar above the phone's own bottom inset: its top padding and the round New button. */
const TAB_BAR = 8 + size.tabNew;

/** Where something must sit to rest on top of the tab bar. */
export function aboveTabBar(bottomInset: number): number {
  return TAB_BAR + Math.max(bottomInset, 10);
}
