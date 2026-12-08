import { formatRupiah } from "@kosttertib/shared";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import { Image, Text } from "react-native";
import { api, errorMessage, uploadFile } from "../api/client";
import { useTheme } from "../theme/ThemeProvider";
import { Field } from "./components";
import { Heading, PillButton, Surface } from "./kit";

/** Penghuni mengirim bukti transfer. Tagihan baru lunas setelah pengelola mengonfirmasi. */
export function ProofForm({
  invoiceId,
  total,
  onSent,
}: {
  invoiceId: string;
  total: number;
  onSent: () => void;
}) {
  const { colors } = useTheme();
  const [amount, setAmount] = useState(String(total));
  const [photo, setPhoto] = useState<string | null>(null);
  const [fileId, setFileId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const value = Number(amount.replace(/\D/g, "") || 0);

  async function pick(from: "camera" | "library") {
    setProblem(null);
    try {
      if (from === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted)
        return setProblem("Izin kamera ditolak. Pilih dari galeri atau ubah izin di pengaturan.");
      const options = { mediaTypes: ["images" as const], quality: 0.6 };
      const r =
        from === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (!r.canceled && r.assets[0]) {
        setPhoto(r.assets[0].uri);
        setFileId(null);
      }
    } catch {
      setProblem("Foto tidak bisa diambil di perangkat ini.");
    }
  }

  async function send() {
    if (busy || !photo) return;
    setBusy(true);
    setProblem(null);
    try {
      // Unggahan disimpan agar percobaan ulang tidak mengirim berkas yang sama lagi.
      const proofFileId = fileId ?? (await uploadFile(photo));
      setFileId(proofFileId);
      await api.payments.submit.mutate({ invoiceId, amount: value, proofFileId });
      onSent();
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Surface>
      <Heading>Kirim bukti transfer</Heading>
      <Text style={{ color: colors.muted }}>Total tagihan {formatRupiah(total)}</Text>
      <Field
        label="Nominal yang ditransfer"
        value={amount}
        onChangeText={setAmount}
        keyboardType="number-pad"
      />
      {photo && (
        <Image
          source={{ uri: photo }}
          accessibilityLabel="Foto bukti transfer"
          style={{ width: "100%", height: 220, borderRadius: 16 }}
          resizeMode="contain"
        />
      )}
      <PillButton title="Foto bukti" tone="dark" onPress={() => pick("camera")} />
      <PillButton title="Pilih dari galeri" tone="soft" onPress={() => pick("library")} />
      {problem && (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {problem}
        </Text>
      )}
      <PillButton
        title={busy ? "Mengirim" : "Kirim bukti"}
        disabled={busy || !photo || value <= 0}
        onPress={send}
      />
    </Surface>
  );
}
