import { Tabs, useRouter } from "expo-router";
import React from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabBar } from "../../src/ui/TabBar";

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <TabBar
          state={props.state}
          onSelect={(name) => router.navigate(`/(tabs)/${name}`)}
          bottomInset={bottom}
        />
      )}
    >
      <Tabs.Screen name="beranda" />
      <Tabs.Screen name="tagihan" />
      <Tabs.Screen name="tiket" />
      <Tabs.Screen name="pengaturan" />
    </Tabs>
  );
}
