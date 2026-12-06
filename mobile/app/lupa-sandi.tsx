import { useRouter } from "expo-router";
import React from "react";
import { doRequestReset, doReset } from "../src/auth/actions";
import { ForgotScreen } from "../src/screens/Forgot";

export default function LupaSandi() {
  const router = useRouter();
  return (
    <ForgotScreen
      onRequest={doRequestReset}
      onReset={doReset}
      onBack={() => router.replace("/login")}
    />
  );
}
