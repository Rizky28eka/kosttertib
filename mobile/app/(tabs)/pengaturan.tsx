import { useRouter } from "expo-router";
import React from "react";
import { View } from "react-native";
import { signOut } from "../../src/api/client";
import { onboarding } from "../../src/onboarding/storage";
import type { ThemeMode } from "../../src/theme/theme";
import { useTheme } from "../../src/theme/ThemeProvider";
import { Body, Button } from "../../src/ui/components";
import { t } from "../../src/ui/strings";

const MODES: { mode: ThemeMode; label: string }[] = [
  { mode: "system", label: t.settings.system },
  { mode: "light", label: t.settings.light },
  { mode: "dark", label: t.settings.dark },
];

export default function Pengaturan() {
  const { colors, mode, setMode } = useTheme();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, gap: 12 }}>
      <Body bold>{t.settings.theme}</Body>
      {MODES.map((m) => (
        <Button
          key={m.mode}
          title={m.mode === mode ? `${m.label} ✓` : m.label}
          onPress={() => setMode(m.mode)}
          secondary={m.mode !== mode}
        />
      ))}
      <View style={{ height: 8 }} />
      <Button
        title={t.settings.changePassword}
        onPress={() => router.push("/ubah-sandi")}
        secondary
      />
      <Button
        title={t.onboarding.replay}
        onPress={async () => {
          await onboarding.reset();
          router.push("/onboarding");
        }}
        secondary
      />
      <View style={{ height: 8 }} />
      <Button
        title={t.settings.logout}
        onPress={async () => {
          await signOut();
          router.replace("/login");
        }}
        secondary
      />
    </View>
  );
}
