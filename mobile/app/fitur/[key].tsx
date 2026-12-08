import { can, type Role } from "@kosttertib/shared";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import { RefreshControl, ScrollView, Share } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, downloadMyData, errorMessage, signOutLocal } from "../../src/api/client";
import { CardList } from "../../src/features/CardList";
import {
  agreementCards,
  bookingCards,
  handoverCards,
  joinCards,
  paymentCards,
  vacantCards,
  waitlistCards,
  type CardModel,
} from "../../src/features/cards";
import { featureTitle, menuFor, type FeatureKey } from "../../src/features/menu";
import { useTheme } from "../../src/theme/ThemeProvider";
import { StateView } from "../../src/ui/components";
import { Heading, PillButton, ScreenTitle } from "../../src/ui/kit";
import { t } from "../../src/ui/strings";
import { useAsync } from "../../src/ui/useAsync";
import { useMe } from "../../src/ui/useMe";

type Section = { title?: string; cards: CardModel[] };

async function load(key: FeatureKey, role: Role, onErased: () => void): Promise<Section[]> {
  switch (key) {
    case "serah-terima":
      return [{ cards: handoverCards(await api.handovers.list.query(), role, api) }];
    case "kontrak":
      return [{ cards: agreementCards(await api.agreements.list.query(), role, api) }];
    case "pembayaran":
      return [{ cards: paymentCards(await api.payments.list.query(), role, api) }];
    case "pemesanan": {
      const [bookings, waitlist] = await Promise.all([
        api.bookings.list.query(),
        api.bookings.waitlist.query(),
      ]);
      const asking = can(role, "booking.request");
      const open = bookings.some((b) => b.status === "pending_dp" || b.status === "confirmed");
      const rooms =
        (asking && !open) || can(role, "booking.manage")
          ? await api.rooms.list.query({ status: "available" })
          : [];
      const joinable = asking
        ? (await api.properties.list.query()).filter(
            (p) => !waitlist.some((w) => w.propertyId === p.id),
          )
        : [];
      return [
        ...(asking ? [{ title: "Kamar kosong", cards: vacantCards(rooms, role, api) }] : []),
        { title: "Pemesanan", cards: bookingCards(bookings, role, api) },
        { title: "Daftar tunggu", cards: waitlistCards(waitlist, rooms, role, api) },
        { title: "Ikut antrean", cards: joinCards(joinable, api) },
      ];
    }
    case "data-saya":
      return [
        {
          cards: [
            {
              id: "export",
              title: "Unduh salinan data",
              lines: ["Berkas JSON berisi data Anda, bisa disimpan atau dibagikan."],
              actions: [
                {
                  label: "Unduh data saya",
                  fields: [{ key: "password", label: "Kata sandi akun", secure: true }],
                  run: async (v) =>
                    Share.share({ message: await downloadMyData(v.password ?? "") }),
                },
              ],
            },
            {
              id: "erase",
              title: "Hapus akun",
              lines: [
                "Nama, email, telepon, sesi, dan foto keluhan dihapus.",
                "Tagihan, pembayaran, bukti bayar, perjanjian bertanda tangan, dan log audit tetap disimpan sebagai arsip.",
              ],
              actions: [
                {
                  label: "Hapus akun saya",
                  tone: "dark",
                  confirm: "Tindakan ini tidak bisa dibatalkan.",
                  fields: [{ key: "password", label: "Kata sandi akun", secure: true }],
                  run: async (v) => {
                    await api.privacy.erase.mutate({ password: v.password ?? "" });
                    onErased();
                  },
                },
              ],
            },
          ],
        },
      ];
  }
}

export default function Fitur() {
  const { key } = useLocalSearchParams<{ key: FeatureKey }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { data: me } = useMe();
  const { data, error, loading, reload } = useAsync(async () => {
    const me = await api.auth.me.query();
    if (!menuFor(me.role).some((m) => m.key === key))
      throw new Error("Anda tidak berwenang membuka halaman ini");
    return load(key, me.role, async () => {
      await signOutLocal();
      router.replace("/login");
    });
  });
  // Segarkan setelah kembali dari layar lain, misalnya formulir serah terima.
  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );
  const empty = !!data && key !== "data-saya" && data.every((s) => s.cards.length === 0);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        padding: 20,
        paddingTop: top + 12,
        paddingBottom: bottom + 30,
        gap: 14,
      }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
    >
      <PillButton title="Kembali" tone="soft" onPress={() => router.back()} />
      <ScreenTitle>{featureTitle(key)}</ScreenTitle>
      {key === "serah-terima" && me && can(me.role, "handover.manage") && (
        <PillButton title="Periksa kamar" onPress={() => router.push("/serah-terima")} />
      )}
      <StateView
        loading={loading && !data}
        error={error}
        empty={!loading && !error && empty}
        emptyText="Belum ada data."
        onRetry={reload}
        retryLabel={t.invoices.retry}
      />
      {data?.map((s, i) => (
        <React.Fragment key={i}>
          {s.title && s.cards.length > 0 && <Heading>{s.title}</Heading>}
          <CardList cards={s.cards} onDone={reload} errorOf={errorMessage} />
        </React.Fragment>
      ))}
    </ScrollView>
  );
}
