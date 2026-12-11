import { env } from "@/server/env";

/** Spanduk instalasi demo. Tidak tampil di instalasi biasa. */
export function DemoNotice() {
  if (!env().DEMO_MODE) return null;
  return (
    <p className="demo-notice" role="note">
      Mode demo: data contoh fiktif dan direset setiap hari pukul 03.00 WIB (tanpa cadangan). Jangan
      memasukkan data pribadi atau data asli.
    </p>
  );
}
