import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { session } from "../src/api/client";
import { isPublicSegment, resolveLaunchRoute } from "../src/auth/launch";
import { onboarding } from "../src/onboarding/storage";
import { BrandSplash } from "../src/screens/BrandSplash";
import { ThemeProvider, useTheme } from "../src/theme/ThemeProvider";

// Splash bawaan tetap tampil sampai JS siap; warnanya sama dengan BrandSplash (tanpa kedipan putih).
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Gate() {
  const { scheme } = useTheme();
  const router = useRouter();
  const segments = useSegments();
  const [ready, setReady] = useState(false);
  const [settled, setSettled] = useState(false);
  const [seen, setSeen] = useState(false);

  // Pulihkan sesi dan penanda perkenalan sebelum layar apa pun diputuskan.
  useEffect(() => {
    Promise.all([session.restore(), onboarding.seen()]).then(([, s]) => {
      setSeen(s);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    let live = true;
    (async () => {
      // restore() memakai cache setelah masuk/keluar, jadi ini murah dan selalu mutakhir.
      const ok = await session.restore();
      if (!live) return;
      const seg = segments[0] as string | undefined;
      const target = resolveLaunchRoute({ ready: true, signedIn: ok, onboardingSeen: seen });
      // Perkenalan boleh dibuka ulang dari Pengaturan saat sudah masuk.
      if (ok && seg !== "onboarding" && (isPublicSegment(seg) || !seg))
        router.replace("/(tabs)/beranda");
      else if (!ok && !isPublicSegment(seg))
        router.replace(target === "onboarding" ? "/onboarding" : "/login");
      setSettled(true);
    })();
    return () => {
      live = false;
    };
  }, [ready, segments, seen, router]);

  useEffect(() => {
    if (settled) void SplashScreen.hideAsync().catch(() => undefined);
  }, [settled]);

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
      </Stack>
      {!settled && (
        <View style={StyleSheet.absoluteFill}>
          <BrandSplash />
        </View>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <Gate />
    </ThemeProvider>
  );
}
