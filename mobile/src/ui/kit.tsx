/** Potongan tampilan bergaya baru: sudut sangat membulat, tombol pil, dan baris berikon. */
import React from "react";
import { Pressable, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Icon, type IconName } from "./Icon";

export function Surface({ children, pad = 18 }: { children: React.ReactNode; pad?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: pad, gap: 10 }}>
      {children}
    </View>
  );
}

export function Heading({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={{ color: colors.text, fontSize: 19, fontWeight: "800" }}
    >
      {children}
    </Text>
  );
}

export function ScreenTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text
        accessibilityRole="header"
        style={{ color: colors.text, fontSize: 30, fontWeight: "800" }}
      >
        {children}
      </Text>
      {sub && <Text style={{ color: colors.muted }}>{sub}</Text>}
    </View>
  );
}

export function PillButton({
  title,
  onPress,
  tone = "accent",
  disabled,
}: {
  title: string;
  onPress: () => void;
  tone?: "accent" | "dark" | "soft";
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const bg = tone === "accent" ? colors.accent : tone === "dark" ? colors.brand : colors.line;
  const fg = tone === "accent" ? colors.onAccent : tone === "dark" ? colors.brandText : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={{
        minHeight: 52,
        borderRadius: 999,
        paddingHorizontal: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: bg,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={{ color: fg, fontWeight: "700", fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: 44,
        paddingHorizontal: 18,
        borderRadius: 999,
        justifyContent: "center",
        backgroundColor: selected ? colors.brand : colors.card,
      }}
    >
      <Text style={{ color: selected ? colors.brandText : colors.text, fontWeight: "600" }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Status({ text, tone }: { text: string; tone?: "ok" | "warn" }) {
  const { colors, scheme } = useTheme();
  const fg =
    tone === "ok"
      ? scheme === "dark"
        ? "#8fd6a6"
        : "#1d6b45"
      : tone === "warn"
        ? colors.warn
        : colors.muted;
  return (
    <View
      style={{
        alignSelf: "flex-start",
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 4,
        backgroundColor: colors.bg,
      }}
    >
      <Text style={{ color: fg, fontSize: 12, fontWeight: "700" }}>{text}</Text>
    </View>
  );
}

export function IconCircle({ name, filled }: { name: IconName; filled?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: filled ? colors.accent : colors.bg,
      }}
    >
      <Icon name={name} color={filled ? colors.onAccent : colors.text} />
    </View>
  );
}

export function Row({
  icon,
  title,
  sub,
  onPress,
}: {
  icon: IconName;
  title: string;
  sub?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 12,
        borderRadius: 22,
        backgroundColor: colors.card,
      }}
    >
      <IconCircle name={icon} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{title}</Text>
        {sub && <Text style={{ color: colors.muted, fontSize: 13 }}>{sub}</Text>}
      </View>
      <Icon name="chevron" color={colors.muted} />
    </Pressable>
  );
}
