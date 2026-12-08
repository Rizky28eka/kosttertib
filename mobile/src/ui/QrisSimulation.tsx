import { formatRupiah } from "@kosttertib/shared";
import React, { useState } from "react";
import { Text } from "react-native";
import { api, errorMessage } from "../api/client";
import { useTheme } from "../theme/ThemeProvider";
import { Heading, PillButton, Surface } from "./kit";
import { useAsync } from "./useAsync";

type Intent = Awaited<ReturnType<typeof api.payments.createQris.mutate>>;

/** Hanya tampil bila server dalam mode simulasi. Lunas ditentukan server, bukan aplikasi. */
export function QrisSimulation({ invoiceId, onPaid }: { invoiceId: string; onPaid: () => void }) {
  const { colors } = useTheme();
  const { data: mode } = useAsync(() => api.payments.onlineMode.query());
  const [intent, setIntent] = useState<Intent | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (mode !== "simulation") return null;

  async function act(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await fn();
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Surface>
      <Heading>QRIS simulasi</Heading>
      <Text style={{ color: colors.warn }}>Tidak ada uang yang berpindah.</Text>
      {intent && (
        <Text selectable style={{ color: colors.text }}>
          {formatRupiah(intent.amount)}
          {"\n"}
          {intent.qrString}
        </Text>
      )}
      {problem && (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {problem}
        </Text>
      )}
      <PillButton
        title={intent ? "Simulasikan pembayaran berhasil" : "Buat kode QRIS"}
        disabled={busy}
        onPress={() =>
          act(async () => {
            if (!intent) return setIntent(await api.payments.createQris.mutate({ invoiceId }));
            await api.payments.simulateQris.mutate({ id: intent.id });
            onPaid();
          })
        }
      />
    </Surface>
  );
}
