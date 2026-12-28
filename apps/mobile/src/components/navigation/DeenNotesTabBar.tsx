import { useRouter } from "expo-router";
import type { BottomTabBarProps } from "expo-router/build/react-navigation/bottom-tabs/types";

import { TabBar, type TabId } from "../../design-system/Chrome";

const TAB_ROUTE: Record<string, Exclude<TabId, "new">> = {
  reflect: "reflect",
  index: "today",
  quran: "quran",
  prayer: "prayer",
};

export function DeenNotesTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const router = useRouter();
  const routeName = state.routes[state.index]?.name ?? "index";
  const active = TAB_ROUTE[routeName] ?? "today";

  return (
    <TabBar
      active={active}
      onSelect={(id) => {
        if (id === "new") {
          router.push("/new-sheet");
          return;
        }
        const target = id === "today" ? "index" : id;
        const route = state.routes.find((r: (typeof state.routes)[number]) => r.name === target);
        if (route) navigateToTab(route.key);
      }}
    />
  );
}