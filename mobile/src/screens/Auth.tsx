import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { isValidEmail, isValidPassword, passwordStrength } from "../auth/password";
import { useTheme } from "../theme/ThemeProvider";
import { HomeIllustration } from "../ui/Illustrations";
import { t } from "../ui/strings";
import {
  AccentButton,
  AuthField,
  Checkbox,
  LinkButton,
  SocialButton,
  StrengthMeter,
} from "./authUi";

export type RegisterInput = { name: string; orgSlug: string; email: string; password: string };

type Props = {
  /** Mengembalikan pesan galat siap tampil, atau null bila berhasil. */
  onLogin: (email: string, password: string) => Promise<string | null>;
  onRegister: (input: RegisterInput) => Promise<string | null>;
  onForgot: () => void;
  onRoomCode: () => void;
  /** Mengembalikan pesan galat siap tampil, atau null bila berhasil masuk. */
  onSocial: (provider: "apple" | "google", orgSlug?: string) => Promise<string | null>;
  initialTab?: "login" | "register";
};

export function AuthScreen({
  onLogin,
  onRegister,
  onForgot,
  onRoomCode,
  onSocial,
  initialTab = "login",
}: Props) {
  const { colors, scheme } = useTheme();
  const [tab, setTab] = useState(initialTab);
  const [name, setName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const register = tab === "register";
  const valid = register
    ? name.trim().length >= 2 &&
      orgSlug.trim().length >= 2 &&
      isValidEmail(email) &&
      isValidPassword(password) &&
      terms
    : isValidEmail(email) && password.length > 0;

  async function submit() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const msg = register
        ? await onRegister({
            name: name.trim(),
            orgSlug: orgSlug.trim().toLowerCase(),
            email: email.trim(),
            password,
          })
        : await onLogin(email.trim(), password);
      if (msg) setError(msg);
      else if (register) {
        setInfo(t.auth.registered);
        setTab("login");
        setPassword("");
        setTerms(false);
      }
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "apple" | "google") {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const msg = await onSocial(
        provider,
        register && orgSlug.trim() ? orgSlug.trim().toLowerCase() : undefined,
      );
      if (msg) setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.authBg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ padding: 20, gap: 14, flexGrow: 1, justifyContent: "center" }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ alignItems: "center" }}>
            <HomeIllustration
              size={register ? 90 : 130}
              accent={colors.accent}
              ink={scheme === "dark" ? "#1B5A49" : "#0B1A16"}
              soft={scheme === "dark" ? "#12302A" : "#D5EEE6"}
            />
          </View>
          <Text
            accessibilityRole="header"
            style={{ color: colors.text, fontSize: 28, fontWeight: "800", textAlign: "center" }}
          >
            {t.appName}
          </Text>
          <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 8 }}>
            {(["login", "register"] as const).map((k) => {
              const on = tab === k;
              const label = k === "login" ? t.auth.tabLogin : t.auth.tabRegister;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="tab"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    setTab(k);
                    setError(null);
                    setInfo(null);
                  }}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    alignItems: "center",
                    justifyContent: "center",
                    borderBottomWidth: 3,
                    borderBottomColor: on ? colors.accent : colors.line,
                  }}
                >
                  <Text style={{ color: on ? colors.text : colors.authMuted, fontWeight: "700" }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {/* Urutan aturan App Store: Apple, Google, lalu pemisah dan email. Ukuran tombol sama. */}
          <SocialButton
            provider="apple"
            label={t.auth.apple}
            onPress={() => social("apple")}
            disabled={busy}
          />
          <SocialButton
            provider="google"
            label={t.auth.google}
            onPress={() => social("google")}
            disabled={busy}
          />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
            <Text style={{ color: colors.authMuted }}>{t.auth.or}</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
          </View>
          {register && (
            <>
              <AuthField
                label={t.auth.name}
                value={name}
                onChangeText={setName}
                autoComplete="name"
              />
              <AuthField
                label={t.auth.orgCode}
                hint={t.auth.orgCodeHint}
                value={orgSlug}
                onChangeText={setOrgSlug}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </>
          )}
          <AuthField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <AuthField
            label={t.login.password}
            value={password}
            onChangeText={setPassword}
            secure
            autoComplete={register ? "new-password" : "password"}
            hint={register ? t.auth.passwordRule : undefined}
          />
          {register && (
            <>
              <StrengthMeter
                level={passwordStrength(password)}
                labels={t.auth.strength}
                a11y={t.auth.strengthLabel}
              />
              <Checkbox
                checked={terms}
                onToggle={() => setTerms(!terms)}
                label={t.auth.termsPrefix}
              />
            </>
          )}
          {info && (
            <Text accessibilityRole="alert" style={{ color: colors.accentText }}>
              {info}
            </Text>
          )}
          {error && (
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>
              {error}
            </Text>
          )}
          <AccentButton
            title={busy ? t.common.loading : register ? t.auth.submitRegister : t.login.submit}
            onPress={submit}
            disabled={!valid}
            busy={busy}
          />
          {!register && (
            <>
              <LinkButton title={t.auth.forgot} onPress={onForgot} />
              <LinkButton
                title={`${t.auth.roomCode} (${t.notConnected.badge.toLowerCase()})`}
                onPress={onRoomCode}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
