import { useRouter } from "expo-router";
import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../../src/api/client";
import { HomeView } from "../../src/screens/HomeView";
import { useTheme } from "../../src/theme/ThemeProvider";
import { StateView } from "../../src/ui/components";
import { t } from "../../src/ui/strings";
import { summarizeInvoices } from "../../src/ui/summary";
import { useAsync } from "../../src/ui/useAsync";

/** Beranda penghuni. Semua angka dari server; tidak ada data contoh. */
export default function Beranda() {
  const router = useRouter();
  const { colors } = useTheme();
  const { top } = useSafeAreaInsets();
  const { data, error, loading, reload } = useAsync(async () => {
    const [me, invoices, announcements, tickets] = await Promise.all([
      api.auth.me.query(),
      api.invoices.list.query(),
      api.announcements.list.query(),
      api.tickets.list.query(),
    ]);
    return { me, invoices, announcements, tickets };
  });

  if (!data)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 20, paddingTop: top + 24 }}>
        <StateView
          loading={loading}
          error={error}
          empty={false}
          emptyText=""
          onRetry={reload}
          retryLabel={t.invoices.retry}
        />
      </View>
    );

  return (
    <HomeView
      name={data.me.name}
      hour={new Date().getHours()}
      summary={summarizeInvoices(data.invoices.map((r) => r.invoice))}
      announcements={data.announcements}
      tickets={data.tickets}
      onOpenInvoices={() => router.push("/(tabs)/tagihan")}
      onOpenTickets={() => router.push("/(tabs)/tiket")}
      onOpenAccount={() => router.push("/(tabs)/pengaturan")}
      refreshing={loading}
      onRefresh={reload}
      topInset={top}
    />
  );
}
