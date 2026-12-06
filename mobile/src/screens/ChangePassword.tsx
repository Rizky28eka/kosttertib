import React, { useState } from "react";
import { ScrollView, Text } from "react-native";
import { isValidPassword } from "../auth/password";
import { useTheme } from "../theme/ThemeProvider";
import { t } from "../ui/strings";
import { AccentButton, AuthField } from "./authUi";

export function ChangePasswordScreen({
  onSubmit,
}: {
  onSubmit: (current: string, next: string) => Promise<string | null>;
}) {
  const { colors } = useTheme();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <ScrollView
      style={{ backgroundColor: colors.authBg }}
      contentContainerStyle={{ padding: 20, gap: 14 }}
      keyboardShouldPersistTaps="handled"
    >
      <AuthField
        label={t.changePassword.current}
        value={current}
        onChangeText={setCurrent}
        secure
        autoComplete="password"
      />
      <AuthField
        label={t.changePassword.next}
        value={next}
        onChangeText={setNext}
        secure
        autoComplete="new-password"
        hint={t.auth.passwordRule}
      />
      {msg && (
        <Text
          accessibilityRole="alert"
          style={{ color: msg.ok ? colors.accentText : colors.danger }}
        >
          {msg.text}
        </Text>
      )}
      <AccentButton
        title={busy ? t.common.loading : t.changePassword.submit}
        busy={busy}
        disabled={!current || !isValidPassword(next)}
        onPress={async () => {
          setBusy(true);
          try {
            const e = await onSubmit(current, next);
            setMsg(e ? { ok: false, text: e } : { ok: true, text: t.changePassword.done });
            if (!e) {
              setCurrent("");
              setNext("");
            }
          } finally {
            setBusy(false);
          }
        }}
      />
    </ScrollView>
  );
}
