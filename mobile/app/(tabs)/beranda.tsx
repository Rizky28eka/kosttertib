import { can } from "@kosttertib/shared";
import { useFocusEffect, useRouter } from "expo-router";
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
    const me = await api.auth.me.query();
    // Hanya minta yang diizinkan untuk peran ini; permintaan lain akan ditolak server.
    const [invoices, announcements, tickets, { unread }] = await Promise.all([
      can(me.role, "invoice.list") ? api.invoices.list.query() : [],
      can(me.role, "announcement.list") ? api.announcements.list.query() : [],
      can(me.role, "ticket.list") ? api.tickets.list.query() : [],
      api.notifications.list.query(),
    ]);
    return { me, invoices, announcements, tickets, unread };
  });

  // Jumlah belum dibaca disegarkan setiap kali Beranda dibuka lagi.
  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );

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
      role={data.me.role}
      onOpenFeature={(key) => router.push(`/fitur/${key}`)}
      hour={new Date().getHours()}
      summary={summarizeInvoices(data.invoices.map((r) => r.invoice))}
      announcements={data.announcements}
      tickets={data.tickets}
      onOpenInvoices={() => router.push("/(tabs)/tagihan")}
      onOpenTickets={() => router.push("/(tabs)/tiket")}
      onOpenAccount={() => router.push("/(tabs)/pengaturan")}
      unread={data.unread}
      onOpenNotifications={() => router.push("/notifikasi")}
      refreshing={loading}
      onRefresh={reload}
      topInset={top}
    />
  );
}
