import type { Role } from "@kosttertib/shared";
import { menuFor, tabsFor, type FeatureKey } from "./menu";

/** Halaman web yang dituju notifikasi, dipetakan ke tab atau layar mobile. */
const TAB: Record<string, string> = { "/tickets": "tiket" };
const FEATURE: Record<string, FeatureKey> = {
  "/payments": "pembayaran",
  "/bookings": "pemesanan",
  "/handovers": "serah-terima",
  "/agreements": "kontrak",
};

/** Hanya tujuan yang dikenal dan boleh dibuka peran ini; selain itu null (tanpa tombol Buka). */
export function routeFor(link: string, role: Role): string | null {
  // Penghuni membayar dari tab Tagihan.
  if (link === "/payments" && role === "tenant") return "/(tabs)/tagihan";
  const tab = TAB[link];
  if (tab) return tabsFor(role).includes(tab) ? `/(tabs)/${tab}` : null;
  const key = FEATURE[link];
  return key && menuFor(role).some((m) => m.key === key) ? `/fitur/${key}` : null;
}
