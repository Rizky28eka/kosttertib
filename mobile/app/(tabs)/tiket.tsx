import {
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABEL,
  TICKET_STATUS_LABEL,
  type TicketStatus,
} from "@kosttertib/shared";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import { Alert, Image, Pressable, ScrollView, Text, View } from "react-native";
import { api, errorMessage, uploadFile } from "../../src/api/client";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Body, Field, StateView } from "../../src/ui/components";
import { Icon } from "../../src/ui/Icon";
import { Chip, Heading, PillButton, ScreenTitle, Status, Surface } from "../../src/ui/kit";
import { t } from "../../src/ui/strings";
import { useAsync } from "../../src/ui/useAsync";

type Category = (typeof TICKET_CATEGORIES)[number];

/** Penghuni membuat tiket keluhan (dengan foto) dan melihat statusnya. */
export default function Tiket() {
  const { colors } = useTheme();
  const { data, error, loading, reload } = useAsync(() => api.tickets.list.query());
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category>("other");
  const [photo, setPhoto] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const { top } = useSafeAreaInsets();
  const rows = data ?? [];

  async function pickPhoto() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
  }

  async function submit() {
    setBusy(true);
    setFormError(null);
    try {
      const photoFileId = photo ? await uploadFile(photo) : undefined;
      await api.tickets.create.mutate({
        title: title.trim(),
        description: description.trim(),
        category,
        photoFileId,
      });
      setTitle("");
      setDescription("");
      setPhoto(null);
      setCategory("other");
      setWriting(false);
      Alert.alert(t.tickets.sent);
      await reload();
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: top + 12, paddingBottom: 130, gap: 14 }}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenTitle sub="Lapor kerusakan dan pantau pengerjaannya.">Keluhan</ScreenTitle>
      {!writing ? (
        <PillButton title={t.tickets.newTitle} onPress={() => setWriting(true)} />
      ) : (
        <Surface>
          <Heading>{t.tickets.newTitle}</Heading>
          <Field label={t.tickets.title} value={title} onChangeText={setTitle} maxLength={160} />
          <Field
            label={t.tickets.description}
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={2000}
          />
          <Text style={{ color: colors.muted }}>{t.tickets.category}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {TICKET_CATEGORIES.map((c) => (
              <Chip
                key={c}
                label={TICKET_CATEGORY_LABEL[c]}
                selected={c === category}
                onPress={() => setCategory(c)}
              />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={photo ? t.tickets.removePhoto : t.tickets.addPhoto}
            onPress={photo ? () => setPhoto(null) : pickPhoto}
            style={{
              minHeight: 96,
              borderRadius: 20,
              borderWidth: 1.5,
              borderStyle: "dashed",
              borderColor: colors.line,
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              overflow: "hidden",
            }}
          >
            {photo ? (
              <Image
                source={{ uri: photo }}
                accessibilityLabel="Foto keluhan"
                style={{ width: "100%", height: 170 }}
              />
            ) : (
              <Icon name="camera" color={colors.muted} size={28} />
            )}
            <Text style={{ color: colors.muted, paddingBottom: photo ? 8 : 0 }}>
              {photo ? t.tickets.removePhoto : t.tickets.addPhoto}
            </Text>
          </Pressable>
          {formError && (
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>
              {formError}
            </Text>
          )}
          <PillButton
            title={busy ? t.common.loading : t.tickets.submit}
            onPress={submit}
            disabled={busy || title.trim().length < 3}
          />
          <PillButton title="Batal" tone="soft" onPress={() => setWriting(false)} />
        </Surface>
      )}

      <StateView
        loading={loading && !data}
        error={error}
        empty={!loading && !error && rows.length === 0}
        emptyText={t.tickets.empty}
        onRetry={reload}
        retryLabel={t.invoices.retry}
      />
      {rows.map((tk) => (
        <Surface key={tk.id}>
          <Status
            text={TICKET_STATUS_LABEL[tk.status as TicketStatus]}
            tone={tk.status === "done" ? "ok" : tk.status === "in_progress" ? "warn" : undefined}
          />
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>{tk.title}</Text>
          {tk.description ? <Body muted>{tk.description}</Body> : null}
        </Surface>
      ))}
    </ScrollView>
  );
}
