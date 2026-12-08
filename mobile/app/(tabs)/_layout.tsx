import { Tabs, useRouter } from "expo-router";
import React from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tabsFor } from "../../src/features/menu";
import { TabBar } from "../../src/ui/TabBar";
import { useMe } from "../../src/ui/useMe";

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const { data: me } = useMe();
  // Sebelum peran diketahui hanya tampilkan tab yang aman untuk semua.
  const visible = me ? tabsFor(me.role) : ["beranda", "pengaturan"];
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <TabBar
          state={props.state}
          visible={visible}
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
