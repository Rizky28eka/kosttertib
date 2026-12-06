import { formatRupiah } from "@kosttertib/shared";
import React from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { api } from "../../src/api/client";
import { useTheme } from "../../src/theme/ThemeProvider";
import { Body, Card, Pill, StateView } from "../../src/ui/components";
import { t } from "../../src/ui/strings";
import { useAsync } from "../../src/ui/useAsync";

/** Penghuni melihat tagihannya sendiri. Server menyaring data; layar ini tidak menyaring apa pun. */
export default function Tagihan() {
  const { colors } = useTheme();
  const { data, error, loading, reload } = useAsync(() => api.invoices.list.query());
  const rows = data ?? [];
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
      <StateView
        loading={loading && !data}
        error={error}
        empty={!loading && !error && rows.length === 0}
        emptyText={t.invoices.empty}
        onRetry={reload}
        retryLabel={t.invoices.retry}
      />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.invoice.id}
        refreshControl={
          <RefreshControl
            refreshing={loading && !!data}
            onRefresh={reload}
            tintColor={colors.brand}
          />
        }
        contentContainerStyle={{ gap: 10 }}
        renderItem={({ item: { invoice: i, roomNumber } }) => (
          <Card>
            <Body bold>
              {i.period} · Kamar {roomNumber}
            </Body>
            <Body>{formatRupiah(i.total)}</Body>
            <Body muted>
              Sewa {formatRupiah(i.rent)} · Listrik {formatRupiah(i.electricity)} · Air{" "}
              {formatRupiah(i.water)} · Internet {formatRupiah(i.internet)}
            </Body>
            <Body muted>
              {t.invoices.due}: {i.dueDate}
            </Body>
            <Pill
              text={t.invoices.status[i.status] ?? i.status}
              tone={i.status === "paid" ? "ok" : i.status === "unpaid" ? "warn" : undefined}
            />
          </Card>
        )}
      />
    </View>
  );
}
