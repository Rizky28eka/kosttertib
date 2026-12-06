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
import { Body, Button, Card, Field, Pill, StateView } from "../../src/ui/components";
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
      contentContainerStyle={{ padding: 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
    >
      <Card>
        <Text
          accessibilityRole="header"
          style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}
        >
          {t.tickets.newTitle}
        </Text>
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
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityState={{ selected: c === category }}
              accessibilityLabel={TICKET_CATEGORY_LABEL[c]}
              onPress={() => setCategory(c)}
              style={{
                minHeight: 44,
                paddingHorizontal: 14,
                justifyContent: "center",
                borderRadius: 999,
                borderWidth: 1,
                borderColor: c === category ? colors.brand : colors.line,
                backgroundColor: c === category ? colors.brand : "transparent",
              }}
            >
              <Text style={{ color: c === category ? colors.brandText : colors.text }}>
                {TICKET_CATEGORY_LABEL[c]}
              </Text>
            </Pressable>
          ))}
        </View>
        {photo && (
          <Image
            source={{ uri: photo }}
            accessibilityLabel="Foto keluhan"
            style={{ width: "100%", height: 160, borderRadius: 8 }}
          />
        )}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button
            title={photo ? t.tickets.removePhoto : t.tickets.addPhoto}
            onPress={photo ? () => setPhoto(null) : pickPhoto}
            secondary
          />
          <Button
            title={busy ? t.common.loading : t.tickets.submit}
            onPress={submit}
            disabled={busy || title.trim().length < 3}
          />
        </View>
        {formError && (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {formError}
          </Text>
        )}
      </Card>

      <StateView
        loading={loading && !data}
        error={error}
        empty={!loading && !error && rows.length === 0}
        emptyText={t.tickets.empty}
        onRetry={reload}
        retryLabel={t.invoices.retry}
      />
      {rows.map((tk) => (
        <Card key={tk.id}>
          <Body bold>{tk.title}</Body>
          {tk.description ? <Body muted>{tk.description}</Body> : null}
          <Pill
            text={TICKET_STATUS_LABEL[tk.status as TicketStatus]}
            tone={tk.status === "done" ? "ok" : tk.status === "in_progress" ? "warn" : undefined}
          />
        </Card>
      ))}
    </ScrollView>
  );
}
