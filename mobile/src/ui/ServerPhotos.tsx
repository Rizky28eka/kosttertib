import React, { useEffect, useState } from "react";
import { Image, ScrollView, Text } from "react-native";
import { fileSource } from "../api/client";
import { useTheme } from "../theme/ThemeProvider";

type Source = Awaited<ReturnType<typeof fileSource>>;

/** Foto dari server; hanya bisa diambil dengan token sesi, dan server memeriksa haknya. */
export function ServerPhotos({ photos }: { photos: { id: string; label: string }[] }) {
  const { colors } = useTheme();
  const [sources, setSources] = useState<Source[]>([]);
  const ids = photos.map((p) => p.id).join(",");
  useEffect(() => {
    let live = true;
    Promise.all(ids.split(",").map(fileSource)).then((s) => live && setSources(s));
    return () => {
      live = false;
    };
  }, [ids]);
  return (
    <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
      {photos.map((p, i) => (
        <React.Fragment key={p.id}>
          {sources[i] ? (
            <Image
              source={sources[i]}
              accessibilityLabel={p.label}
              style={{ width: 120, height: 120, borderRadius: 16, backgroundColor: colors.line }}
            />
          ) : (
            <Text style={{ color: colors.muted }}>Memuat foto</Text>
          )}
        </React.Fragment>
      ))}
    </ScrollView>
  );
}
