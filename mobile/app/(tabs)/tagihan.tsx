import { can, formatRupiah } from "@kosttertib/shared";
import React, { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../../src/api/client";
import { useTheme } from "../../src/theme/ThemeProvider";
import { StateView } from "../../src/ui/components";
import { Chip, ScreenTitle, Status, Surface } from "../../src/ui/kit";
import { ProofForm } from "../../src/ui/ProofForm";
import { QrisSimulation } from "../../src/ui/QrisSimulation";
import { t } from "../../src/ui/strings";
import { longDate, monthLabel } from "../../src/ui/summary";
import { useAsync } from "../../src/ui/useAsync";
import { useMe } from "../../src/ui/useMe";

const FILTERS = [
  ["all", "Semua"],
  ["unpaid", "Belum lunas"],
  ["paid", "Lunas"],
] as const;

/** Penghuni melihat tagihannya sendiri. Server menyaring data per akun. */
export default function Tagihan() {
  const { colors } = useTheme();
  const { top } = useSafeAreaInsets();
  const { data, error, loading, reload } = useAsync(() => api.invoices.list.query());
  const pending = useAsync(() => api.payments.list.query({ status: "pending" }));
  const { data: me } = useMe();
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [open, setOpen] = useState<string | null>(null);
  const rows = (data ?? []).filter((r) => filter === "all" || r.invoice.status === filter);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: top + 12, paddingBottom: 130, gap: 14 }}
      refreshControl={
        <RefreshControl
          refreshing={loading && !!data}
          onRefresh={() => {
            void reload();
            void pending.reload();
          }}
        />
      }
    >
      <ScreenTitle sub="Ketuk tagihan untuk melihat rinciannya.">Tagihan</ScreenTitle>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {FILTERS.map(([key, label]) => (
          <Chip key={key} label={label} selected={filter === key} onPress={() => setFilter(key)} />
        ))}
      </View>
      <StateView
        loading={loading && !data}
        error={error}
        empty={!loading && !error && rows.length === 0}
        emptyText={t.invoices.empty}
        onRetry={reload}
        retryLabel={t.invoices.retry}
      />
      {rows.map(({ invoice: i, roomNumber }) => {
        const expanded = open === i.id;
        const waiting = pending.data?.some((p) => p.payment.invoiceId === i.id);
        // Selagi daftar pembayaran belum termuat, formulir disembunyikan agar tidak mengirim ganda.
        const payable =
          expanded && i.status === "unpaid" && me && can(me.role, "payment.submit") && pending.data;
        return (
          <React.Fragment key={i.id}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={`Tagihan ${monthLabel(i.period)} kamar ${roomNumber}`}
              onPress={() => setOpen(expanded ? null : i.id)}
            >
              <Surface>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                  <Text style={{ color: colors.muted }}>
                    {monthLabel(i.period)}, kamar {roomNumber}
                  </Text>
                  <Status
                    text={t.invoices.status[i.status] ?? i.status}
                    tone={i.status === "paid" ? "ok" : i.status === "unpaid" ? "warn" : undefined}
                  />
                </View>
                <Text style={{ color: colors.text, fontSize: 28, fontWeight: "800" }}>
                  {formatRupiah(i.total)}
                </Text>
                <Text style={{ color: colors.muted }}>
                  {t.invoices.due} {longDate(i.dueDate)}
                </Text>
                {expanded &&
                  (
                    [
                      ["Sewa", i.rent],
                      ["Listrik", i.electricity],
                      ["Air", i.water],
                      ["Internet", i.internet],
                      ["Denda", i.lateFee],
                      ["Potongan", -i.discount],
                    ] as const
                  )
                    .filter(([, value]) => value !== 0)
                    .map(([label, value]) => (
                      <View
                        key={label}
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          borderTopWidth: 1,
                          borderTopColor: colors.line,
                          paddingTop: 8,
                        }}
                      >
                        <Text style={{ color: colors.muted }}>{label}</Text>
                        <Text style={{ color: colors.text, fontWeight: "700" }}>
                          {formatRupiah(value)}
                        </Text>
                      </View>
                    ))}
              </Surface>
            </Pressable>
            {payable &&
              (waiting ? (
                <Text style={{ color: colors.warn }}>
                  Bukti sudah dikirim, menunggu pemeriksaan pengelola.
                </Text>
              ) : (
                <>
                  <QrisSimulation invoiceId={i.id} onPaid={() => void reload()} />
                  <ProofForm
                    invoiceId={i.id}
                    total={i.total}
                    onSent={() => void pending.reload()}
                  />
                </>
              ))}
          </React.Fragment>
        );
      })}
    </ScrollView>
  );
}
