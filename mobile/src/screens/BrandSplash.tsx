import React from "react";
import { Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { t } from "../ui/strings";
import { Logo } from "../ui/Illustrations";

/** Splash dalam aplikasi: warna sama dengan splash bawaan (tanpa kedipan), tampil selama sesi dipulihkan. */
export function BrandSplash() {
  const { colors } = useTheme();
  return (
    <View
      testID="splash"
      accessibilityLabel={t.appName}
      style={{
        flex: 1,
        backgroundColor: colors.authBg,
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
      }}
    >
      <Logo accent={colors.accent} ink={colors.onAccent} />
      <Text style={{ color: colors.text, fontSize: 28, fontWeight: "800" }}>{t.appName}</Text>
      <Text style={{ color: colors.authMuted }}>{t.auth.tagline}</Text>
    </View>
  );
}
