"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Menampilkan pesan dari server (mis. ?e=...) sebagai toast. Pemanggil memberi `key` baru tiap render
 * server supaya galat yang sama (salah kata sandi dua kali) muncul lagi.
 */
export function ToastMessage({ type, message }: { type: "error" | "success"; message: string }) {
  useEffect(() => {
    // id mencegah toast ganda saat React menjalankan efek dua kali di mode pengembangan.
    toast[type](message, { id: message });
  }, [type, message]);
  return null;
}
