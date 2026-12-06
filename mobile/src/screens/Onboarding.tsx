import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { AnnounceIllustration, BillIllustration, TicketIllustration } from "../ui/Illustrations";
import { t } from "../ui/strings";
import { AccentButton } from "./authUi";

const ART = [BillIllustration, TicketIllustration, AnnounceIllustration];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { colors, scheme } = useTheme();
  const [i, setI] = useState(0);
  const slides = t.onboarding.slides;
  const last = i === slides.length - 1;
  const Art = ART[i]!;
  const art =
    scheme === "dark" ? { ink: "#1B5A49", soft: "#12302A" } : { ink: "#0B1A16", soft: "#D5EEE6" };
  const slide = slides[i]!;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.authBg }}>
      <View style={{ alignItems: "flex-end", paddingHorizontal: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.onboarding.skip}
          onPress={onDone}
          style={{ minHeight: 44, minWidth: 64, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ color: colors.accentText, fontWeight: "600" }}>{t.onboarding.skip}</Text>
        </Pressable>
      </View>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 28,
          gap: 20,
        }}
      >
        <Art accent={colors.accent} ink={art.ink} soft={art.soft} />
        <Text
          accessibilityRole="header"
          style={{ color: colors.text, fontSize: 26, fontWeight: "800", textAlign: "center" }}
        >
          {slide.title}
        </Text>
        <Text style={{ color: colors.authMuted, fontSize: 16, textAlign: "center" }}>
          {slide.body}
        </Text>
      </View>
      <View style={{ padding: 20, gap: 16 }}>
        <View
          accessible
          accessibilityLabel={t.onboarding.page(i + 1, slides.length)}
          style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}
        >
          {slides.map((_, n) => (
            <View
              key={n}
              style={{
                width: n === i ? 24 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: n === i ? colors.accent : colors.line,
              }}
            />
          ))}
        </View>
        <AccentButton
          title={last ? t.onboarding.start : t.onboarding.next}
          onPress={last ? onDone : () => setI(i + 1)}
        />
      </View>
    </SafeAreaView>
  );
}
