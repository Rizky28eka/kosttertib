import React, { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { t } from "../ui/strings";
import { AccentButton, AuthField, LinkButton } from "./authUi";

function Badge() {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignSelf: "center",
        borderColor: colors.warn,
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 2,
      }}
    >
      <Text style={{ color: colors.warn, fontSize: 12 }}>{t.notConnected.badge}</Text>
    </View>
  );
}

/** Layar masuk dengan kode kamar. Server belum punya alur ini, jadi tombol dimatikan dan diberi tanda jelas. */
export function RoomCodeScreen({ onBack }: { onBack: () => void }) {
  const { colors } = useTheme();
  const [code, setCode] = useState("");
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.authBg, padding: 20, gap: 14 }}>
      <Badge />
      <Text
        accessibilityRole="header"
        style={{ color: colors.text, fontSize: 24, fontWeight: "800", textAlign: "center" }}
      >
        {t.notConnected.roomTitle}
      </Text>
      <Text style={{ color: colors.authMuted, textAlign: "center" }}>
        {t.notConnected.roomBody}
      </Text>
      <AuthField
        label={t.notConnected.roomCode}
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
      />
      <AccentButton title={t.login.submit} onPress={() => undefined} disabled />
      <LinkButton title={t.notConnected.back} onPress={onBack} />
    </SafeAreaView>
  );
}

/** Verifikasi OTP: 6 kotak, hitung mundur, kirim ulang. Belum tersambung ke server. */
export function OtpScreen({ onBack, seconds = 30 }: { onBack: () => void; seconds?: number }) {
  const { colors } = useTheme();
  const [code, setCode] = useState("");
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.authBg, padding: 20, gap: 14 }}>
      <Badge />
      <Text
        accessibilityRole="header"
        style={{ color: colors.text, fontSize: 24, fontWeight: "800", textAlign: "center" }}
      >
        {t.notConnected.otpTitle}
      </Text>
      <Text style={{ color: colors.authMuted, textAlign: "center" }}>{t.notConnected.otpBody}</Text>
      <View style={{ flexDirection: "row", gap: 8, justifyContent: "center" }}>
        {Array.from({ length: 6 }, (_, i) => (
          <View
            key={i}
            style={{
              width: 44,
              height: 52,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: i === code.length ? colors.accent : colors.line,
              backgroundColor: colors.card,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: colors.text, fontSize: 22 }}>{code[i] ?? ""}</Text>
          </View>
        ))}
      </View>
      <TextInput
        accessibilityLabel={t.notConnected.otpTitle}
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        style={{
          minHeight: 44,
          color: colors.text,
          textAlign: "center",
          borderWidth: 1,
          borderColor: colors.line,
          borderRadius: 10,
          backgroundColor: colors.card,
        }}
      />
      <AccentButton title={t.notConnected.verify} onPress={() => undefined} disabled />
      {left > 0 ? (
        <Text style={{ color: colors.authMuted, textAlign: "center" }}>
          {t.notConnected.resendIn(left)}
        </Text>
      ) : (
        <LinkButton title={t.notConnected.resend} onPress={() => setLeft(seconds)} />
      )}
      <LinkButton title={t.notConnected.back} onPress={onBack} />
    </SafeAreaView>
  );
}
