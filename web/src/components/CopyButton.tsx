"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Menyalin tautan penuh halaman publik. */
export function CopyButton({ path }: { path: string }) {
  const [label, setLabel] = useState("Salin tautan");
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() =>
        navigator.clipboard.writeText(new URL(path, window.location.origin).href).then(
          () => setLabel("Tautan disalin"),
          () => setLabel("Gagal menyalin"),
        )
      }
    >
      {label}
    </Button>
  );
}
