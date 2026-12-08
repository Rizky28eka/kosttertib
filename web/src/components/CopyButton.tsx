"use client";
import { useState } from "react";

/** Menyalin tautan penuh halaman publik. */
export function CopyButton({ path }: { path: string }) {
  const [label, setLabel] = useState("Salin tautan");
  return (
    <button
      type="button"
      className="secondary"
      onClick={() =>
        navigator.clipboard.writeText(new URL(path, window.location.origin).href).then(
          () => setLabel("Tautan disalin"),
          () => setLabel("Gagal menyalin"),
        )
      }
    >
      {label}
    </button>
  );
}
