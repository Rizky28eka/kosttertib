import React, { useState } from "react";
import { Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Field } from "../ui/components";
import { PillButton, Status, Surface } from "../ui/kit";
import { ServerPhotos } from "../ui/ServerPhotos";
import type { CardAction, CardModel } from "./cards";

/** Daftar kartu beserta tindakannya; isian dan konfirmasi dibuka di dalam kartu. */
export function CardList({
  cards,
  onDone,
  errorOf,
}: {
  cards: CardModel[];
  onDone: () => void;
  errorOf: (e: unknown) => string;
}) {
  return (
    <>
      {cards.map((c) => (
        <CardItem key={c.id} card={c} onDone={onDone} errorOf={errorOf} />
      ))}
    </>
  );
}

function CardItem({
  card,
  onDone,
  errorOf,
}: {
  card: CardModel;
  onDone: () => void;
  errorOf: (e: unknown) => string;
}) {
  const { colors } = useTheme();
  const [pending, setPending] = useState<CardAction | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  async function run(action: CardAction) {
    // Cegah ketukan ganda saat permintaan masih berjalan.
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action.run(values);
      setPending(null);
      setValues({});
      onDone();
    } catch (e) {
      setError(errorOf(e));
    } finally {
      setBusy(false);
    }
  }

  const choose = (a: CardAction) => (a.fields || a.confirm ? setPending(a) : run(a));

  return (
    <Surface>
      {card.badge && <Status text={card.badge.text} tone={card.badge.tone} />}
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>{card.title}</Text>
      {card.lines.map((line, i) => (
        <Text key={i} style={{ color: colors.muted }}>
          {line}
        </Text>
      ))}
      {!!card.photos?.length && <ServerPhotos photos={card.photos} />}
      {card.document && (
        <>
          <PillButton
            title={reading ? "Tutup isi perjanjian" : "Baca isi perjanjian"}
            tone="soft"
            onPress={() => setReading(!reading)}
          />
          {reading && (
            <Text selectable style={{ color: colors.text, lineHeight: 22 }}>
              {card.document}
            </Text>
          )}
        </>
      )}
      {error && (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </Text>
      )}
      {pending ? (
        <View style={{ gap: 10 }}>
          {pending.confirm && <Text style={{ color: colors.warn }}>{pending.confirm}</Text>}
          {pending.fields?.map((f) => (
            <Field
              key={f.key}
              label={f.label}
              secureTextEntry={f.secure}
              autoCapitalize={f.secure ? "none" : "sentences"}
              value={values[f.key] ?? ""}
              onChangeText={(v) => setValues((old) => ({ ...old, [f.key]: v }))}
            />
          ))}
          <PillButton
            title="Ya, lanjutkan"
            disabled={busy || !!pending.fields?.some((f) => !values[f.key]?.trim())}
            onPress={() => run(pending)}
          />
          <PillButton title="Kembali" tone="soft" onPress={() => setPending(null)} />
        </View>
      ) : (
        card.actions.map((a) => (
          <PillButton
            key={a.label}
            title={a.label}
            tone={a.tone}
            disabled={busy}
            onPress={() => choose(a)}
          />
        ))
      )}
    </Surface>
  );
}
