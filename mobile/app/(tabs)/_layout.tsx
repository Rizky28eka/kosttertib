import { Tabs } from "expo-router";
import React from "react";
import { useTheme } from "../../src/theme/ThemeProvider";
import { t } from "../../src/ui/strings";

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.text,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen name="tagihan" options={{ title: t.tabs.invoices }} />
      <Tabs.Screen name="tiket" options={{ title: t.tabs.tickets }} />
      <Tabs.Screen name="pengaturan" options={{ title: t.tabs.settings }} />
    </Tabs>
  );
}
