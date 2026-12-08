import React, { useState } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

/** Tombol identitas: isi aksen, teks gelap (kontras 5,74:1). Sentuh minimal 44 pt. */
export function AccentButton({
  title,
  onPress,
  disabled,
  busy,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const { colors } = useTheme();
  const off = !!disabled || !!busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: off, busy: !!busy }}
      onPress={onPress}
      disabled={off}
      style={{
        minHeight: 48,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 16,
        backgroundColor: colors.accent,
        opacity: off ? 0.45 : 1,
      }}
    >
      <Text style={{ color: colors.onAccent, fontWeight: "700", fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

export function LinkButton({ title, onPress }: { title: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={title}
      onPress={onPress}
      style={{ minHeight: 44, justifyContent: "center", alignItems: "center" }}
    >
      <Text style={{ color: colors.accentText, fontWeight: "600" }}>{title}</Text>
    </Pressable>
  );
}

export function AuthField({
  label,
  hint,
  secure,
  ...props
}: TextInputProps & { label: string; hint?: string; secure?: boolean; testID?: string }) {
  const { colors } = useTheme();
  const [shown, setShown] = useState(false);
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: colors.authMuted, fontSize: 13 }}>{label}</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: 48,
          borderRadius: 999,
          borderWidth: focus ? 2 : 1,
          borderColor: focus ? colors.accent : colors.line,
          backgroundColor: colors.card,
          paddingHorizontal: 12,
        }}
      >
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.authMuted}
          secureTextEntry={secure && !shown}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={{ flex: 1, minHeight: 44, color: colors.text, fontSize: 16 }}
          {...props}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            onPress={() => setShown((v) => !v)}
            style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: colors.accentText, fontWeight: "600" }}>
              {shown ? "Sembunyi" : "Lihat"}
            </Text>
          </Pressable>
        )}
      </View>
      {hint ? <Text style={{ color: colors.authMuted, fontSize: 12 }}>{hint}</Text> : null}
    </View>
  );
}

export function Checkbox({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: checked ? colors.accent : colors.authMuted,
          backgroundColor: checked ? colors.accent : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {checked ? <Text style={{ color: colors.onAccent, fontWeight: "800" }}>✓</Text> : null}
      </View>
      <Text style={{ color: colors.text, flex: 1 }}>{label}</Text>
    </Pressable>
  );
}

export function StrengthMeter({
  level,
  labels,
  a11y,
}: {
  level: 0 | 1 | 2 | 3;
  labels: string[];
  a11y: (s: string) => string;
}) {
  const { colors } = useTheme();
  if (level === 0) return null;
  const color = level === 1 ? colors.danger : level === 2 ? colors.warn : colors.accentText;
  return (
    <View accessible accessibilityLabel={a11y(labels[level]!)} style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {[1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor: i <= level ? color : colors.line,
            }}
          />
        ))}
      </View>
      <Text style={{ color, fontSize: 12 }}>{labels[level]}</Text>
    </View>
  );
}

/** Tombol masuk sosial berukuran sama. Apple: hitam/putih sesuai pedoman; Google: putih bergaris. */
export function SocialButton({
  provider,
  label,
  onPress,
  disabled,
}: {
  provider: "apple" | "google";
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { scheme, colors } = useTheme();
  const apple = provider === "apple";
  const bg = apple ? (scheme === "dark" ? "#FFFFFF" : "#000000") : "#FFFFFF";
  const fg = apple ? (scheme === "dark" ? "#000000" : "#FFFFFF") : "#1F1F1F";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={{
        minHeight: 48,
        borderRadius: 999,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        backgroundColor: bg,
        borderWidth: apple ? 0 : 1,
        borderColor: colors.line,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={{ color: fg, fontSize: 18, fontWeight: "700" }}>{apple ? "\uF8FF" : "G"}</Text>
      <Text style={{ color: fg, fontSize: 16, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
