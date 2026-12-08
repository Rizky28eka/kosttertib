import {
  can,
  formatRupiah,
  HANDOVER_CONDITION_LABEL,
  HANDOVER_CONDITIONS,
} from "@kosttertib/shared";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Image, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage, uploadFile } from "../src/api/client";
import {
  draftItems,
  emptyItem,
  formProblem,
  MAX_PHOTOS,
  photoCount,
  uploadPhotos,
  type DraftItem,
} from "../src/features/handover-form";
import { useTheme } from "../src/theme/ThemeProvider";
import { Field, StateView } from "../src/ui/components";
import { Chip, Heading, PillButton, ScreenTitle, Surface } from "../src/ui/kit";
import { ServerPhotos } from "../src/ui/ServerPhotos";
import { t } from "../src/ui/strings";
import { useAsync } from "../src/ui/useAsync";

type Type = "checkin" | "checkout";

/** Pengelola memeriksa kamar: pilih kontrak, catat kondisi tiap barang, dan foto. */
export default function SerahTerimaBaru() {
  const router = useRouter();
  const { colors } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { data, error, loading, reload } = useAsync(async () => {
    const me = await api.auth.me.query();
    if (!can(me.role, "handover.manage"))
      throw new Error("Anda tidak berwenang membuka halaman ini");
    const [contracts, handovers] = await Promise.all([
      api.contracts.list.query(),
      api.handovers.list.query(),
    ]);
    return { contracts: contracts.filter((c) => c.contract.status === "active"), handovers };
  });
  const [contractId, setContractId] = useState<string | null>(null);
  const [type, setType] = useState<Type>("checkin");
  const [items, setItems] = useState<DraftItem[]>([emptyItem()]);
  const [deduction, setDeduction] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const find = (id: string, kind: Type) =>
    data?.handovers.find((h) => h.contractId === id && h.type === kind);
  const current = contractId ? find(contractId, type) : undefined;
  const decided = !!(current?.confirmedAt || current?.overriddenAt);

  // Draf yang sudah ada dimuat dulu agar menyimpan tidak menghapus isinya.
  function open(id: string, kind: Type) {
    const existing = find(id, kind);
    // Serah terima keluar yang baru berangkat dari daftar barang saat masuk.
    const base = existing?.items ?? (kind === "checkout" ? find(id, "checkin")?.items : undefined);
    setContractId(id);
    setType(kind);
    setItems(draftItems(base));
    setDeduction(existing?.deductionAmount ? String(existing.deductionAmount) : "");
    setProblem(null);
  }

  const change = (index: number, patch: Partial<DraftItem>) =>
    setItems((old) => old.map((i, n) => (n === index ? { ...i, ...patch } : i)));

  async function addPhoto(index: number, from: "camera" | "library") {
    setProblem(null);
    try {
      if (from === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted)
        return setProblem("Izin kamera ditolak. Pilih dari galeri atau ubah izin di pengaturan.");
      const options = { mediaTypes: ["images" as const], quality: 0.6 };
      const r =
        from === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (!r.canceled && r.assets[0])
        change(index, { newPhotos: [...items[index]!.newPhotos, r.assets[0].uri] });
    } catch {
      setProblem("Foto tidak bisa diambil di perangkat ini.");
    }
  }

  async function save() {
    if (!contractId || busy) return;
    const found = formProblem(items);
    if (found) return setProblem(found);
    setBusy(true);
    setProblem(null);
    try {
      const uploaded = await uploadPhotos(items, uploadFile, setItems);
      await api.handovers.save.mutate({
        contractId,
        type,
        items: uploaded,
        deductionAmount: type === "checkout" ? Number(deduction.replace(/\D/g, "") || 0) : 0,
      });
      router.back();
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setBusy(false);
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
      keyboardShouldPersistTaps="handled"
    >
      <PillButton title="Kembali" tone="soft" onPress={() => router.back()} />
      <ScreenTitle sub="Catat kondisi kamar. Penghuni menyetujuinya dari akunnya.">
        Periksa kamar
      </ScreenTitle>
      <StateView
        loading={loading && !data}
        error={error}
        empty={!!data && data.contracts.length === 0}
        emptyText="Belum ada kontrak aktif."
        onRetry={reload}
        retryLabel={t.invoices.retry}
      />
      {data?.contracts.map((c) => (
        <Chip
          key={c.contract.id}
          label={`Kamar ${c.roomNumber}, ${c.tenantName}`}
          selected={c.contract.id === contractId}
          onPress={() => open(c.contract.id, type)}
        />
      ))}
      {contractId && (
        <>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip
              label="Masuk"
              selected={type === "checkin"}
              onPress={() => open(contractId, "checkin")}
            />
            <Chip
              label="Keluar"
              selected={type === "checkout"}
              onPress={() => open(contractId, "checkout")}
            />
          </View>
          {decided ? (
            <Text style={{ color: colors.warn }}>
              Serah terima ini sudah diputuskan dan tidak bisa diubah.
            </Text>
          ) : (
            <>
              {items.map((item, n) => (
                <Surface key={n}>
                  <Heading>{`Barang ${n + 1}`}</Heading>
                  <Field
                    label={`Nama barang ${n + 1}`}
                    value={item.name}
                    onChangeText={(name) => change(n, { name })}
                    maxLength={80}
                  />
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {HANDOVER_CONDITIONS.map((c) => (
                      <Chip
                        key={c}
                        label={HANDOVER_CONDITION_LABEL[c]}
                        selected={item.condition === c}
                        onPress={() => change(n, { condition: c })}
                      />
                    ))}
                  </View>
                  <Field
                    label={`Catatan barang ${n + 1}`}
                    value={item.note}
                    onChangeText={(note) => change(n, { note })}
                    maxLength={300}
                  />
                  {item.photoIds.length > 0 && (
                    <ServerPhotos
                      photos={item.photoIds.map((id, i) => ({
                        id,
                        label: `Foto ${i + 1} ${item.name}`,
                      }))}
                    />
                  )}
                  {item.newPhotos.map((uri) => (
                    <Image
                      key={uri}
                      source={{ uri }}
                      accessibilityLabel={`Foto baru ${item.name}`}
                      style={{ width: "100%", height: 160, borderRadius: 16 }}
                    />
                  ))}
                  {photoCount(item) < MAX_PHOTOS && (
                    <>
                      <PillButton
                        title="Ambil foto"
                        tone="dark"
                        onPress={() => addPhoto(n, "camera")}
                      />
                      <PillButton
                        title="Pilih dari galeri"
                        tone="soft"
                        onPress={() => addPhoto(n, "library")}
                      />
                    </>
                  )}
                  {items.length > 1 && (
                    <PillButton
                      title={`Hapus barang ${n + 1}`}
                      tone="soft"
                      onPress={() => setItems((old) => old.filter((_, i) => i !== n))}
                    />
                  )}
                </Surface>
              ))}
              <PillButton
                title="Tambah barang"
                tone="soft"
                onPress={() => setItems((old) => [...old, emptyItem()])}
              />
              {type === "checkout" && (
                <Field
                  label={`Potongan deposit (maksimal ${formatRupiah(
                    data?.contracts.find((c) => c.contract.id === contractId)?.contract.deposit ??
                      0,
                  )})`}
                  value={deduction}
                  onChangeText={setDeduction}
                  keyboardType="number-pad"
                />
              )}
              {problem && (
                <Text accessibilityRole="alert" style={{ color: colors.danger }}>
                  {problem}
                </Text>
              )}
              <PillButton
                title={busy ? t.common.loading : "Simpan serah terima"}
                disabled={busy}
                onPress={save}
              />
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}
