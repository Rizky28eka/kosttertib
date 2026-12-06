import React, { useState } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { isValidEmail, isValidPassword } from "../auth/password";
import { useTheme } from "../theme/ThemeProvider";
import { t } from "../ui/strings";
import { AccentButton, AuthField, LinkButton } from "./authUi";

type Props = {
  onRequest: (email: string) => Promise<string | null>;
  onReset: (token: string, next: string) => Promise<string | null>;
  onBack: () => void;
};

/** Lupa kata sandi: minta petunjuk (jawaban selalu sama), lalu atur ulang dengan kode dari email. */
export function ForgotScreen({ onRequest, onReset, onBack }: Props) {
  const { colors } = useTheme();
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<string | null>, after: () => void) {
    setBusy(true);
    setError(null);
    try {
      const msg = await fn();
      if (msg) setError(msg);
      else after();
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.authBg }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 14 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text
          accessibilityRole="header"
          style={{ color: colors.text, fontSize: 24, fontWeight: "800", textAlign: "center" }}
        >
          {t.forgot.title}
        </Text>
        {step === "request" && (
          <>
            <Text style={{ color: colors.authMuted, textAlign: "center" }}>{t.forgot.intro}</Text>
            <AuthField
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <AccentButton
              title={busy ? t.common.loading : t.forgot.send}
              onPress={() =>
                run(
                  () => onRequest(email.trim()),
                  () => setStep("reset"),
                )
              }
              disabled={!isValidEmail(email)}
              busy={busy}
            />
            <Text style={{ color: colors.authMuted, fontSize: 12, textAlign: "center" }}>
              {t.forgot.emailNote}
            </Text>
          </>
        )}
        {step === "reset" && (
          <>
            <Text
              accessibilityRole="alert"
              style={{ color: colors.accentText, textAlign: "center" }}
            >
              {t.forgot.sent}
            </Text>
            <AuthField
              label={t.forgot.token}
              value={token}
              onChangeText={setToken}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <AuthField
              label={t.forgot.newPassword}
              value={next}
              onChangeText={setNext}
              secure
              autoComplete="new-password"
              hint={t.auth.passwordRule}
            />
            <AccentButton
              title={busy ? t.common.loading : t.forgot.reset}
              onPress={() =>
                run(
                  () => onReset(token.trim(), next),
                  () => setStep("done"),
                )
              }
              disabled={token.trim().length < 10 || !isValidPassword(next)}
              busy={busy}
            />
          </>
        )}
        {step === "done" && (
          <Text accessibilityRole="alert" style={{ color: colors.accentText }}>
            {t.forgot.done}
          </Text>
        )}
        {error && (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </Text>
        )}
        <LinkButton title={t.forgot.back} onPress={onBack} />
      </ScrollView>
    </SafeAreaView>
  );
}
