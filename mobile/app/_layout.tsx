import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import { session } from "../src/api/client";
import { ThemeProvider, useTheme } from "../src/theme/ThemeProvider";

function Gate() {
  const { scheme } = useTheme();
  const router = useRouter();
  const segments = useSegments();
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  // Pulihkan sesi dari penyimpanan aman saat aplikasi dibuka.
  useEffect(() => {
    session.restore().then((ok) => {
      setSignedIn(ok);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const onLogin = segments[0] === "login";
    if (!signedIn && !onLogin) router.replace("/login");
    if (signedIn && onLogin) router.replace("/(tabs)/tagihan");
  }, [ready, signedIn, segments, router]);

  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <Gate />
    </ThemeProvider>
  );
}
