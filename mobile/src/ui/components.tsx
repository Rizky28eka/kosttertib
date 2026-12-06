import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { useTheme } from "../theme/ThemeProvider";

export function Button({
  title,
  onPress,
  disabled,
  secondary,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[
        s.button,
        {
          backgroundColor: secondary ? "transparent" : colors.brand,
          borderColor: colors.line,
          borderWidth: secondary ? 1 : 0,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <Text style={{ color: secondary ? colors.text : colors.brandText, fontWeight: "600" }}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: colors.muted }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[
          s.input,
          { color: colors.text, borderColor: colors.line, backgroundColor: colors.card },
        ]}
        {...props}
      />
    </View>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
      {children}
    </View>
  );
}

export function Body({
  children,
  muted,
  bold,
}: {
  children: React.ReactNode;
  muted?: boolean;
  bold?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Text style={{ color: muted ? colors.muted : colors.text, fontWeight: bold ? "700" : "400" }}>
      {children}
    </Text>
  );
}

export function Pill({ text, tone }: { text: string; tone?: "ok" | "warn" | "bad" }) {
  const { colors } = useTheme();
  const c =
    tone === "ok"
      ? colors.brand
      : tone === "bad"
        ? colors.danger
        : tone === "warn"
          ? colors.warn
          : colors.muted;
  return (
    <View
      style={{
        borderColor: c,
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 2,
        alignSelf: "flex-start",
      }}
    >
      <Text style={{ color: c, fontSize: 12 }}>{text}</Text>
    </View>
  );
}

/** Status memuat, galat, dan kosong ditangani di satu tempat. */
export function StateView({
  loading,
  error,
  empty,
  emptyText,
  onRetry,
  retryLabel,
}: {
  loading: boolean;
  error: string | null;
  empty: boolean;
  emptyText: string;
  onRetry: () => void;
  retryLabel: string;
}) {
  const { colors } = useTheme();
  if (loading)
    return (
      <ActivityIndicator
        accessibilityLabel="Memuat"
        color={colors.brand}
        style={{ marginTop: 24 }}
      />
    );
  if (error)
    return (
      <View style={{ gap: 8, marginTop: 16 }}>
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </Text>
        <Button title={retryLabel} onPress={onRetry} secondary />
      </View>
    );
  if (empty) return <Text style={{ color: colors.muted, marginTop: 16 }}>{emptyText}</Text>;
  return null;
}

const s = StyleSheet.create({
  button: {
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12 },
  card: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 6 },
});
