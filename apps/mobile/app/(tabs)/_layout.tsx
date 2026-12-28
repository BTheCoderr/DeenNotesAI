import { Tabs } from "expo-router";

import { PRIMARY_TAB_ORDER } from "../../src/contracts/nav";
import { DeenNotesTabBar } from "../../src/components/navigation/DeenNotesTabBar";

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <DeenNotesTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: "none" },
      }}
    >
      {PRIMARY_TAB_ORDER.map((tab) => (
        <Tabs.Screen
          key={tab.id}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarAccessibilityLabel: tab.a11yLabel,
          }}
        />
      ))}
    </Tabs>
  );
}
