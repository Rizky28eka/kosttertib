import { Stack } from "expo-router";
import React from "react";
import { doChangePassword } from "../src/auth/actions";
import { ChangePasswordScreen } from "../src/screens/ChangePassword";
import { t } from "../src/ui/strings";

export default function UbahSandi() {
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t.changePassword.title }} />
      <ChangePasswordScreen onSubmit={doChangePassword} />
    </>
  );
}
