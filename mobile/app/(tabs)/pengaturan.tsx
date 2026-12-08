import { ROLE_LABEL } from "@kosttertib/shared";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, signOut } from "../../src/api/client";
import { onboarding } from "../../src/onboarding/storage";
import type { ThemeMode } from "../../src/theme/theme";
import { useTheme } from "../../src/theme/ThemeProvider";
import { Chip, Heading, Row, ScreenTitle, Surface } from "../../src/ui/kit";
import { t } from "../../src/ui/strings";
import { initials } from "../../src/ui/summary";
import { useAsync } from "../../src/ui/useAsync";

const MODES: { mode: ThemeMode; label: string }[] = [
  { mode: "system", label: t.settings.system },
  { mode: "light", label: t.settings.light },
  { mode: "dark", label: t.settings.dark },
];

export default function Pengaturan() {
  const { colors, mode, setMode } = useTheme();
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const { data: me } = useAsync(() => api.auth.me.query());
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: top + 12, paddingBottom: 130, gap: 14 }}
    >
      <ScreenTitle>Akun</ScreenTitle>
      {me && (
        <Surface>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                backgroundColor: colors.accent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: colors.onAccent, fontSize: 20, fontWeight: "800" }}>
                {initials(me.name)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>{me.name}</Text>
              <Text style={{ color: colors.muted }}>{me.email}</Text>
              <Text style={{ color: colors.muted }}>{ROLE_LABEL[me.role]}</Text>
            </View>
          </View>
        </Surface>
      )}
      <Heading>{t.settings.theme}</Heading>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {MODES.map((m) => (
          <Chip
            key={m.mode}
            label={m.label}
            selected={m.mode === mode}
            onPress={() => setMode(m.mode)}
          />
        ))}
      </View>
      <Heading>Lainnya</Heading>
      <Row
        icon="lock"
        title={t.settings.changePassword}
        onPress={() => router.push("/ubah-sandi")}
      />
      <Row
        icon="replay"
        title={t.onboarding.replay}
        onPress={async () => {
          await onboarding.reset();
          router.push("/onboarding");
        }}
      />
      <Row
        icon="exit"
        title={t.settings.logout}
        onPress={async () => {
          await signOut();
          router.replace("/login");
        }}
      />
    </ScrollView>
  );
}
