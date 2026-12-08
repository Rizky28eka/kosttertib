import {
  can,
  formatRupiah,
  TICKET_STATUS_LABEL,
  type Role,
  type TicketStatus,
} from "@kosttertib/shared";
import React from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Icon, type IconName } from "../ui/Icon";
import { menuFor, type FeatureKey } from "../features/menu";
import { Heading, IconCircle, PillButton, Row, Status, Surface } from "../ui/kit";
import { greeting, initials, longDate } from "../ui/summary";

export type HomeProps = {
  name: string;
  role: Role;
  onOpenFeature: (key: FeatureKey) => void;
  hour: number;
  summary: { count: number; total: number; nextDue: string | null };
  announcements: { id: string; title: string; body: string }[];
  tickets: { id: string; title: string; status: string }[];
  onOpenInvoices: () => void;
  onOpenTickets: () => void;
  onOpenAccount: () => void;
  unread: number;
  onOpenNotifications: () => void;
  refreshing: boolean;
  onRefresh: () => void;
  topInset: number;
};

export function HomeView(p: HomeProps) {
  const { colors } = useTheme();
  const due = p.summary.count > 0;
  const bills = can(p.role, "invoice.list");
  const complaints = can(p.role, "ticket.list");
  const staff = p.role === "owner" || p.role === "manager";
  const shortcuts: { label: string; icon: IconName; onPress: () => void }[] = [
    ...(bills ? [{ label: "Tagihan", icon: "receipt" as const, onPress: p.onOpenInvoices }] : []),
    ...(complaints
      ? [
          {
            label: can(p.role, "ticket.create") && !staff ? "Lapor keluhan" : "Keluhan",
            icon: "wrench" as const,
            onPress: p.onOpenTickets,
          },
        ]
      : []),
    { label: "Akun saya", icon: "user", onPress: p.onOpenAccount },
  ];
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        padding: 20,
        paddingTop: p.topInset + 12,
        paddingBottom: 130,
        gap: 18,
      }}
      refreshControl={<RefreshControl refreshing={p.refreshing} onRefresh={p.onRefresh} />}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View
          style={{
            width: 50,
            height: 50,
            borderRadius: 25,
            backgroundColor: colors.accent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: colors.onAccent, fontWeight: "800" }}>{initials(p.name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>{greeting(p.hour)},</Text>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>{p.name}</Text>
        </View>
      </View>

      <PillButton
        title={p.unread > 0 ? `Notifikasi (${p.unread} baru)` : "Notifikasi"}
        tone="soft"
        onPress={p.onOpenNotifications}
      />

      {/* Kartu utama: yang paling ditanyakan penghuni adalah berapa dan kapan. */}
      {bills && (
        <View style={{ borderRadius: 30, padding: 22, backgroundColor: "#1f3a2a", gap: 6 }}>
          <Text style={{ color: "#cfd8cc" }}>
            {due
              ? `${p.summary.count} tagihan belum ${staff ? "lunas" : "dibayar"}`
              : "Status tagihan"}
          </Text>
          <Text style={{ color: "#fdfaf0", fontSize: due ? 36 : 26, fontWeight: "800" }}>
            {due ? formatRupiah(p.summary.total) : "Semua tagihan lunas"}
          </Text>
          {due && p.summary.nextDue && (
            <Text style={{ color: "#cfd8cc" }}>Jatuh tempo {longDate(p.summary.nextDue)}</Text>
          )}
          <View style={{ marginTop: 14, alignSelf: "flex-start" }}>
            <PillButton title="Lihat tagihan" onPress={p.onOpenInvoices} />
          </View>
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 12 }}>
        {shortcuts.map((s) => (
          <Pressable
            key={s.label}
            accessibilityRole="button"
            accessibilityLabel={s.label}
            onPress={s.onPress}
            style={{
              flex: 1,
              alignItems: "center",
              gap: 8,
              paddingVertical: 16,
              borderRadius: 24,
              backgroundColor: colors.card,
            }}
          >
            <IconCircle name={s.icon} />
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>{s.label}</Text>
          </Pressable>
        ))}
      </View>

      <Heading>Layanan</Heading>
      {menuFor(p.role).map((m) => (
        <Row key={m.key} icon={m.icon} title={m.title} onPress={() => p.onOpenFeature(m.key)} />
      ))}

      <Heading>Pengumuman</Heading>
      {p.announcements.length === 0 && (
        <Text style={{ color: colors.muted }}>Belum ada pengumuman.</Text>
      )}
      {p.announcements.slice(0, 2).map((a) => (
        <Surface key={a.id}>
          <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <IconCircle name="megaphone" filled />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: colors.text, fontWeight: "800" }}>{a.title}</Text>
              <Text style={{ color: colors.muted }} numberOfLines={3}>
                {a.body}
              </Text>
            </View>
          </View>
        </Surface>
      ))}

      {complaints && <Heading>Keluhan terbaru</Heading>}
      {complaints && p.tickets.length === 0 && (
        <Text style={{ color: colors.muted }}>Belum ada keluhan.</Text>
      )}
      {p.tickets.slice(0, 3).map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="button"
          accessibilityLabel={`Keluhan ${t.title}`}
          onPress={p.onOpenTickets}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 16,
            borderRadius: 22,
            backgroundColor: colors.card,
          }}
        >
          <Text style={{ color: colors.text, fontWeight: "700", flex: 1 }}>{t.title}</Text>
          <Status
            text={TICKET_STATUS_LABEL[t.status as TicketStatus] ?? t.status}
            tone={t.status === "done" ? "ok" : t.status === "in_progress" ? "warn" : undefined}
          />
          <Icon name="chevron" color={colors.muted} />
        </Pressable>
      ))}
    </ScrollView>
  );
}
