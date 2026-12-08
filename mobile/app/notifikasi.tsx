import { NOTIFICATION_LABEL } from "@kosttertib/shared";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage } from "../src/api/client";
import { routeFor } from "../src/features/notifications";
import { useTheme } from "../src/theme/ThemeProvider";
import { StateView } from "../src/ui/components";
import { Chip, Heading, PillButton, ScreenTitle, Status, Surface } from "../src/ui/kit";
import { t } from "../src/ui/strings";
import { useAsync } from "../src/ui/useAsync";

const CHANNELS = [
  ["inApp", "Di aplikasi"],
  ["push", "Push"],
  ["email", "Email"],
] as const;

/** Notifikasi milik pengguna beserta preferensinya. */
export default function Notifikasi() {
  const router = useRouter();
  const { colors } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { data, error, loading, reload } = useAsync(async () => {
    const [me, list, preferences] = await Promise.all([
      api.auth.me.query(),
      api.notifications.list.query(),
      api.notifications.preferences.query(),
    ]);
    return { me, ...list, preferences };
  });
  const [problem, setProblem] = useState<string | null>(null);

  async function act(fn: () => Promise<unknown>) {
    setProblem(null);
    try {
      await fn();
      await reload();
    } catch (e) {
      setProblem(errorMessage(e));
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        padding: 20,
        paddingTop: top + 12,
        paddingBottom: bottom + 30,
        gap: 14,
      }}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
    >
      <PillButton title="Kembali" tone="soft" onPress={() => router.back()} />
      <ScreenTitle>Notifikasi</ScreenTitle>
      <StateView
        loading={loading && !data}
        error={error}
        empty={!!data && data.items.length === 0}
        emptyText="Belum ada notifikasi."
        onRetry={reload}
        retryLabel={t.invoices.retry}
      />
      {problem && (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {problem}
        </Text>
      )}
      {!!data?.unread && (
        <PillButton
          title={`Tandai semua terbaca (${data.unread})`}
          tone="soft"
          onPress={() => act(() => api.notifications.markAllRead.mutate())}
        />
      )}
      {data?.items.map((n) => {
        const to = routeFor(n.link, data.me.role);
        return (
          <Surface key={n.id}>
            {!n.readAt && <Status text="Baru" tone="warn" />}
            <Heading>{n.title}</Heading>
            <Text style={{ color: colors.muted }}>{n.body}</Text>
            {(to || !n.readAt) && (
              <PillButton
                title={to ? "Buka" : "Tandai terbaca"}
                tone="dark"
                onPress={() =>
                  act(async () => {
                    if (!n.readAt) await api.notifications.markRead.mutate({ id: n.id });
                    if (to) router.push(to as never);
                  })
                }
              />
            )}
          </Surface>
        );
      })}
      {data && <Heading>Preferensi</Heading>}
      {data?.preferences.map((p) => (
        <Surface key={p.type}>
          <Text style={{ color: colors.text, fontWeight: "700" }}>
            {NOTIFICATION_LABEL[p.type]}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {CHANNELS.map(([key, label]) => (
              <Chip
                key={key}
                label={label}
                selected={p[key]}
                onPress={() =>
                  act(() => api.notifications.setPreference.mutate({ ...p, [key]: !p[key] }))
                }
              />
            ))}
          </View>
        </Surface>
      ))}
    </ScrollView>
  );
}
