import { useRouter } from "expo-router";
import React from "react";
import { doLogin, doRegister, doSocial } from "../src/auth/actions";
import { AuthScreen } from "../src/screens/Auth";

export default function Login() {
  const router = useRouter();
  return (
    <AuthScreen
      onLogin={async (email, password) => {
        const err = await doLogin(email, password);
        if (!err) router.replace("/(tabs)/tagihan");
        return err;
      }}
      onRegister={doRegister}
      onSocial={async (provider, orgSlug) => {
        const err = await doSocial(provider, orgSlug);
        if (!err) router.replace("/(tabs)/tagihan");
        return err;
      }}
      onForgot={() => router.push("/lupa-sandi")}
      onRoomCode={() => router.push("/kode-kamar")}
    />
  );
}
