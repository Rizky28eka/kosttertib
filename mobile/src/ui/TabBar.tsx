import React from "react";
import { Pressable, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Icon, type IconName } from "./Icon";

const TABS: Record<string, { label: string; icon: IconName }> = {
  beranda: { label: "Beranda", icon: "home" },
  tagihan: { label: "Tagihan", icon: "receipt" },
  tiket: { label: "Keluhan", icon: "wrench" },
  pengaturan: { label: "Akun", icon: "user" },
};

type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  onSelect: (name: string) => void;
  visible: string[];
  bottomInset: number;
};

/** Bilah navigasi pil mengambang; tab aktif melebar dan menampilkan namanya. */
export function TabBar({ state, onSelect, visible, bottomInset }: Props) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        position: "absolute",
        left: 20,
        right: 20,
        bottom: bottomInset + 10,
        flexDirection: "row",
        justifyContent: "space-between",
        padding: 8,
        borderRadius: 999,
        backgroundColor: colors.card,
        shadowColor: "#000",
        shadowOpacity: 0.14,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      }}
    >
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab || !visible.includes(route.name)) return null;
        const active = state.index === i;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(route.name)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              minHeight: 48,
              minWidth: 56,
              paddingHorizontal: active ? 20 : 12,
              borderRadius: 999,
              backgroundColor: active ? colors.brand : "transparent",
            }}
          >
            <Icon name={tab.icon} color={active ? colors.brandText : colors.muted} />
            {active && (
              <Text style={{ color: colors.brandText, fontWeight: "700" }}>{tab.label}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
